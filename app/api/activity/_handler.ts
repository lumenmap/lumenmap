import { NextResponse } from "next/server";
import { metrics } from "@/lib/telemetry/metrics";
import { getActivityData, CredentialsMissingError, UpstreamQueryFailedError } from "@/lib/hubble/activity";
import {
  BigQueryCircuitOpenError,
  BigQueryLimitExceededError,
} from "@/lib/hubble/errors";
import { hasBigQueryCredentials } from "@/lib/hubble/client";
import {
  estimateActivityBytes,
  formatEstimateBytes,
  getActivityEstimateSoftLimit,
  requiresActivityEstimate,
} from "@/lib/hubble/activity-estimate";
import { buildClassicDefiBreakdowns } from "@/lib/defi/classic-defi";
import { buildAccountLifecycle } from "@/lib/metrics/account-lifecycle";
import { resolveDataSource } from "@/lib/data-source";
import { getFixtureActivityData } from "@/lib/fixtures/activity";
import {
  classifyError,
  createCorrelationId,
  endTimer,
  logError,
  logInfo,
  startTimer,
} from "@/lib/log";
import {
  isDashboardNetworkId,
  resolveDashboardNetwork,
  type DashboardNetworkId,
} from "@/lib/network";
import {
  isValidPeriod,
  parseCustomPeriod,
  PERIOD_OPTIONS,
  previousPeriodAnchor,
} from "@/lib/periods";
import { NO_STORE_HEADERS, activityCacheHeaders } from "@/lib/http/cache-headers";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  ActivityResponseValidationError,
  publicValidationErrorBody,
  validateActivityResponse,
} from "@/lib/schemas/validate-activity-response";
import type {
  ActivityDataset,
  ActivityRawResearchResponse,
  ActivityVisualizationResponse,
  ActivityWindow,
  ApiErrorResponse,
  Period,
} from "@/lib/types";

export type ActivityFetcher = (
  period: Period,
  correlationId?: string,
  network?: DashboardNetworkId,
  options?: { anchor?: Date },
) => Promise<ActivityDataset>;

const SUPPORTED_PERIODS = PERIOD_OPTIONS.map((period) => period.value);

function recordActivityResponseSize(
  period: string,
  status: "2xx" | "4xx" | "5xx",
  payload: unknown,
): void {
  const bytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  metrics.record({ endpoint: "activity", period, status }, bytes);
}

export function parseActivityPeriod(
  periodParam: string | null,
):
  | { ok: true; period: Period }
  | { ok: false; body: ApiErrorResponse; status: 400 } {
  if (periodParam === null) {
    return { ok: true, period: "1d" };
  }

  // Try to validate the period (handles both presets and custom ranges)
  if (!isValidPeriod(periodParam)) {
    // Check if it's an invalid custom period for better error messaging
    if (periodParam.startsWith("custom:")) {
      const parsed = parseCustomPeriod(periodParam);
      if (!parsed.ok) {
        return {
          ok: false,
          body: {
            code: "INVALID_PERIOD",
            message: parsed.error,
          },
          status: 400,
        };
      }
    }
    
    return {
      ok: false,
      body: {
        code: "INVALID_PERIOD",
        message: "Unsupported activity period.",
        supported: SUPPORTED_PERIODS,
      },
      status: 400,
    };
  }

  return { ok: true, period: periodParam };
}

/**
 * Parses the optional `window` query param. `prev` serves the equal-length
 * window immediately before the active one (treemap diff mode, #447);
 * anything else than `prev` or absent means the active window.
 */
export function parseActivityWindow(
  windowParam: string | null,
):
  | { ok: true; window: ActivityWindow }
  | { ok: false; body: ApiErrorResponse; status: 400 } {
  if (windowParam === null || windowParam === "current") {
    return { ok: true, window: "current" };
  }

  if (windowParam === "prev") {
    return { ok: true, window: "prev" };
  }

  return {
    ok: false,
    body: {
      code: "INVALID_WINDOW",
      message: "Unsupported activity window.",
      supported: ["current", "prev"],
    },
    status: 400,
  };
}

export function toVisualizationResponse(
  data: ActivityDataset,
): ActivityVisualizationResponse {
  return {
    period: data.period,
    start: data.start,
    end: data.end,
    source: data.source,
    sourceTimestamp: data.sourceTimestamp,
    isPeriodComplete: data.isPeriodComplete,
    kpis: data.kpis,
    treemaps: data.treemaps,
    protocols: data.protocols,
    timeseries: data.timeseries,
    heatmap: data.heatmap,
    assetVolumes: data.assetVolumes,
    classicDeFi: buildClassicDefiBreakdowns(data.accounts),
    liquidityFlow: data.liquidityFlow,
    accountLifecycle: buildAccountLifecycle(data.categories),
    metricProvenance: data.metricProvenance,
  };
}

export function toRawResearchResponse(
  data: ActivityDataset,
): ActivityRawResearchResponse {
  return {
    period: data.period,
    start: data.start,
    end: data.end,
    source: data.source,
    sourceTimestamp: data.sourceTimestamp,
    isPeriodComplete: data.isPeriodComplete,
    rows: {
      categories: data.categories,
      transactionCategories: data.transactionCategories,
      contracts: data.contracts,
      accounts: data.accounts,
      sorobanFunctions: data.sorobanFunctions,
      sorobanFunctionContracts: data.sorobanFunctionContracts,
      usdcPaymentVolume: data.usdcPaymentVolume,
      assetVolumes: data.assetVolumes,
      usdcCategories: data.usdcCategories,
      usdcAccounts: data.usdcAccounts,
    },
  };
}

export async function handleActivityRequest(
  request: Request,
  fetchActivityData: ActivityFetcher = getActivityData,
) {
  const limited = enforceRateLimit(request, "v1");
  if (limited) return limited;

  const correlationId = createCorrelationId();
  const timer = startTimer();
  const { searchParams } = new URL(request.url);
  const parsed = parseActivityPeriod(searchParams.get("period"));
  const networkParam = searchParams.get("network");
  if (networkParam !== null && !isDashboardNetworkId(networkParam)) {
    const body: ApiErrorResponse = {
      code: "INVALID_NETWORK",
      message: "Unsupported network. Use mainnet or testnet.",
      supported: ["mainnet", "testnet"],
    };
    recordActivityResponseSize(networkParam, "4xx", body);
    return NextResponse.json(body, {
      status: 400,
      headers: NO_STORE_HEADERS,
    });
  }
  const network = resolveDashboardNetwork(networkParam);

  const parsedWindow = parseActivityWindow(searchParams.get("window"));
  if (!parsedWindow.ok) {
    recordActivityResponseSize(
      searchParams.get("window") ?? "",
      "4xx",
      parsedWindow.body,
    );
    return NextResponse.json(parsedWindow.body, {
      status: parsedWindow.status,
      headers: NO_STORE_HEADERS,
    });
  }
  const window: ActivityWindow = parsedWindow.window;

  if (!parsed.ok) {
    recordActivityResponseSize(
      new URL(request.url).searchParams.get("period") ?? "",
      "4xx",
      parsed.body,
    );
    return NextResponse.json(parsed.body, {
      status: parsed.status,
      headers: NO_STORE_HEADERS,
    });
  }

  logInfo({
    event: "activity.request.start",
    correlationId,
    period: parsed.period,
  });

  // Fixture mode is opt-in only (LUMENMAP_DATA_SOURCE=fixture) and blocked in production.
  let dataSourceMode: "live" | "fixture" = "live";
  try {
    dataSourceMode = resolveDataSource();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logError({
      event: "activity.request.error",
      correlationId,
      period: parsed.period,
      durationMs: endTimer(timer),
      errorClass: "validation",
      errorMessage: message,
    });
    return NextResponse.json(
      { code: "INVALID_DATA_SOURCE", message },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (searchParams.get("estimateOnly") === "true") {
    try {
      const gate = await activityEstimateGate(parsed.period, window, dataSourceMode, searchParams);
      return gate ?? new NextResponse(null, { status: 204, headers: NO_STORE_HEADERS });
    } catch {
      return NextResponse.json(
        { code: "ESTIMATE_UNAVAILABLE", message: "Unable to estimate this range. Please try again later." },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }
  }

  if (fetchActivityData === getActivityData && dataSourceMode === "fixture") {
    // The same gate applies to fixture mode, using deterministic estimates.
    const gate = await activityEstimateGate(parsed.period, window, dataSourceMode, searchParams);
    if (gate) return gate;
    const data = getFixtureActivityData(parsed.period, network, window);
    const validated = validateActivityResponse({
      ...toVisualizationResponse(data),
      source: "fixture",
      fixture: true,
    });
    logInfo({
      event: "activity.request.complete",
      correlationId,
      period: parsed.period,
      durationMs: endTimer(timer),
    });
    recordActivityResponseSize(parsed.period, "2xx", validated);
    return NextResponse.json(validated, {
      headers: activityCacheHeaders({
        isPeriodComplete: validated.isPeriodComplete,
      }),
    });
  }

  try {
    if (fetchActivityData === getActivityData) {
      const gate = await activityEstimateGate(parsed.period, window, dataSourceMode, searchParams);
      if (gate) return gate;
    }
    const data = await fetchActivityData(
      parsed.period,
      correlationId,
      network,
      // Anchor inside the previous equal-length window so the resolved range
      // ends exactly where the active window starts.
      window === "prev"
        ? { anchor: previousPeriodAnchor(parsed.period) }
        : {},
    );
    const validated = validateActivityResponse(toVisualizationResponse(data));
    logInfo({
      event: "activity.request.complete",
      correlationId,
      period: parsed.period,
      durationMs: endTimer(timer),
    });
    recordActivityResponseSize(parsed.period, "2xx", validated);
    return NextResponse.json(validated, {
      headers: activityCacheHeaders({
        isPeriodComplete: validated.isPeriodComplete,
      }),
    });
  } catch (error) {
    if (error instanceof CredentialsMissingError) {
      logError({
        event: "activity.request.error",
        correlationId,
        period: parsed.period,
        durationMs: endTimer(timer),
        errorClass: "validation",
        errorMessage: error.message,
      });
      const body: ApiErrorResponse = {
        code: "CREDENTIALS_MISSING",
        message: "BigQuery credentials are not configured.",
      };
      recordActivityResponseSize(parsed.period, "5xx", body);
      return NextResponse.json(body, { status: 503 });
    }

    if (error instanceof UpstreamQueryFailedError) {
      logError({
        event: "activity.request.error",
        correlationId,
        period: parsed.period,
        durationMs: endTimer(timer),
        errorClass: "provider",
        errorMessage: error.message,
      });
      const body: ApiErrorResponse = {
        code: "UPSTREAM_QUERY_FAILED",
        message: "Failed to query upstream data source. Please try again later.",
      };
      recordActivityResponseSize(parsed.period, "5xx", body);
      return NextResponse.json(body, { status: 503 });
    }

    if (error instanceof BigQueryCircuitOpenError) {
      logError({
        event: "activity.request.error",
        correlationId,
        period: parsed.period,
        durationMs: endTimer(timer),
        errorClass: "provider",
        errorMessage: error.message,
      });
      const retrySec = String(Math.max(1, Math.ceil(error.retryAfterMs / 1000)));
      const body: ApiErrorResponse = {
        code: "UPSTREAM_CIRCUIT_OPEN",
        message: "Upstream analytics warehouse is temporarily unavailable. Please retry shortly.",
      };
      recordActivityResponseSize(parsed.period, "5xx", body);
      return NextResponse.json(body, {
        status: 503,
        headers: { ...NO_STORE_HEADERS, "Retry-After": retrySec },
      });
    }

    if (error instanceof BigQueryLimitExceededError) {
      logError({
        event: "activity.request.error",
        correlationId,
        period: parsed.period,
        durationMs: endTimer(timer),
        errorClass: "provider",
        errorMessage: error.message,
      });
      return NextResponse.json(
        {
          code: "LIMIT_EXCEEDED",
          message: "Query scan budget exceeded. Please narrow the time range or filters to reduce data usage.",
        } satisfies ApiErrorResponse,
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (error instanceof ActivityResponseValidationError) {
      console.error(`[activity] ${error.diagnostic}`);
      logError({
        event: "activity.request.error",
        correlationId,
        period: parsed.period,
        durationMs: endTimer(timer),
        errorClass: "validation",
        errorMessage: error.diagnostic,
      });
      {
        const body = publicValidationErrorBody();
        recordActivityResponseSize(parsed.period, "5xx", body);
        return NextResponse.json(body, {
          status: 500,
          headers: NO_STORE_HEADERS,
        });
      }
    }

    const message =
      error instanceof Error ? error.message : "Failed to fetch activity data";
    console.error("[activity] Failed to fetch activity data:", message, error);
    logError({
      event: "activity.request.error",
      correlationId,
      period: parsed.period,
      durationMs: endTimer(timer),
      errorClass: classifyError(error),
      errorMessage: message,
    });

    const body: ApiErrorResponse = {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred. Please try again later.",
    };

    return NextResponse.json(body, {
      status: 500,
      headers: NO_STORE_HEADERS,
    });
  }
}

async function activityEstimateGate(
  period: Period,
  window: ActivityWindow,
  mode: "live" | "fixture",
  searchParams: URLSearchParams,
): Promise<NextResponse | null> {
  if (!requiresActivityEstimate(period)) return null;
  if (mode === "live" && !hasBigQueryCredentials()) {
    throw new CredentialsMissingError("BigQuery credentials are required.");
  }
  const anchor = window === "prev" ? previousPeriodAnchor(period) : undefined;
  const estimateBytes = await estimateActivityBytes(period, mode, anchor);
  const limitBytes = getActivityEstimateSoftLimit();
  if (
    estimateBytes <= limitBytes ||
    (searchParams.get("confirmEstimate") === "true" && searchParams.get("estimateOnly") !== "true")
  ) return null;
  return NextResponse.json({
    code: "ACTIVITY_ESTIMATE_CONFIRMATION_REQUIRED",
    message: `Estimated BigQuery scan: ${formatEstimateBytes(estimateBytes)}; soft limit: ${formatEstimateBytes(limitBytes)}. Continue with this range?`,
    estimateBytes,
    limitBytes,
  }, { status: 409, headers: NO_STORE_HEADERS });
}

export async function handleRawActivityRequest(
  request: Request,
  fetchActivityData: ActivityFetcher = getActivityData,
) {
  const limited = enforceRateLimit(request, "v1");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = parseActivityPeriod(searchParams.get("period"));

  if (!parsed.ok) {
    return NextResponse.json(parsed.body, {
      status: parsed.status,
      headers: NO_STORE_HEADERS,
    });
  }

  try {
    if (fetchActivityData === getActivityData) {
      const gate = await activityEstimateGate(parsed.period, "current", "live", searchParams);
      if (gate) return gate;
    }
    const data = await fetchActivityData(parsed.period);
    return NextResponse.json(toRawResearchResponse(data), {
      headers: activityCacheHeaders({ isPeriodComplete: data.isPeriodComplete }),
    });
  } catch (error) {
    if (error instanceof BigQueryCircuitOpenError) {
      const retrySec = String(Math.max(1, Math.ceil(error.retryAfterMs / 1000)));
      return NextResponse.json(
        {
          code: "UPSTREAM_CIRCUIT_OPEN",
          message: "Upstream analytics warehouse is temporarily unavailable. Please retry shortly.",
        } satisfies ApiErrorResponse,
        { status: 503, headers: { ...NO_STORE_HEADERS, "Retry-After": retrySec } },
      );
    }

    if (error instanceof BigQueryLimitExceededError) {
      return NextResponse.json(
        {
          code: "LIMIT_EXCEEDED",
          message: "Query scan budget exceeded. Please narrow the time range or filters to reduce data usage.",
        } satisfies ApiErrorResponse,
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to fetch activity data";
    console.error(
      "[activity/raw] Failed to fetch activity data:",
      message,
      error,
    );

    const body: ApiErrorResponse = {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred. Please try again later.",
    };

    return NextResponse.json(body, {
      status: 500,
      headers: NO_STORE_HEADERS,
    });
  }
}

export async function GET(request: Request) {
  return handleActivityRequest(request);
}
