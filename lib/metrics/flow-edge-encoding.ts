import {
  FLOW_EDGE_STROKE_MAX,
  FLOW_EDGE_STROKE_MIN,
  encodeFlowEdgeWeight,
  formatFlowAssetAmount,
  formatFlowOpCount,
  type FlowEdgeScale,
  type FlowEdgeWeightMetric,
} from "@/lib/metrics/flow-methodology-anchors";

export type { FlowEdgeScale, FlowEdgeWeightMetric };

/** Static weight encoding consumed by the table's edge weight bar. */
export interface FlowEdgeEncoding {
  /** Clamped stroke width in CSS pixels. */
  strokeWidth: number;
  /** Clamped opacity in [0, 1]. */
  opacity: number;
  /** Human-readable tooltip with unit-correct values. */
  tooltip: string;
}

export interface FlowEdgeLegendTick {
  label: string;
  strokeWidth: number;
}

export interface FlowEdgeLegendSummary {
  metric: FlowEdgeWeightMetric;
  scale: FlowEdgeScale;
  opsOnlyFallback: boolean;
  modeLabel: string;
  scaleLabel: string;
  ticks: FlowEdgeLegendTick[];
}

/** Structural subset of a flow edge needed to derive its weight. */
export interface FlowEdgeWeightSource {
  id: string;
  /** Aggregated operation count for the edge. */
  operationCount: number;
  /** Aggregated amount in minor units (stroops, 7 decimals). */
  amount: string;
  /** False when the edge contains operations without a reliable amount. */
  amountComplete?: boolean;
  /** Asset code keyed to the amount, when reported. */
  asset?: { code: string };
}

const STROOPS_PER_UNIT = 10_000_000;

function edgeAmountUnits(edge: FlowEdgeWeightSource): number | null {
  if (edge.amountComplete === false) return null;
  const parsed = Number(edge.amount);
  return Number.isFinite(parsed) && parsed > 0 ? parsed / STROOPS_PER_UNIT : null;
}

export function resolveFlowEdgeMetric(
  edges: readonly FlowEdgeWeightSource[],
  preferred: FlowEdgeWeightMetric = "asset_amount",
): { metric: FlowEdgeWeightMetric; opsOnlyFallback: boolean } {
  if (preferred === "op_count") {
    return { metric: "op_count", opsOnlyFallback: false };
  }
  const hasAmounts = edges.some((edge) => edgeAmountUnits(edge) !== null);
  return hasAmounts
    ? { metric: "asset_amount", opsOnlyFallback: false }
    : { metric: "op_count", opsOnlyFallback: edges.length > 0 };
}

/**
 * Derive per-edge weight encodings (stroke width, opacity, tooltip) for the
 * whole graph in one pass.
 */
export function encodeFlowEdges(
  edges: readonly FlowEdgeWeightSource[],
  metric: FlowEdgeWeightMetric,
  scale: FlowEdgeScale = "linear",
): Map<string, FlowEdgeEncoding> {
  const values = edges.map((edge) =>
    metric === "asset_amount" ? edgeAmountUnits(edge) : edge.operationCount,
  );
  const finite = values.filter(
    (value): value is number => typeof value === "number" && Number.isFinite(value),
  );
  const minMetric = finite.length > 0 ? Math.min(...finite) : 0;
  const maxMetric = finite.length > 0 ? Math.max(...finite) : 0;

  const encodings = new Map<string, FlowEdgeEncoding>();
  edges.forEach((edge, index) => {
    const encoded = encodeFlowEdgeWeight({
      metric,
      scale,
      opCount: edge.operationCount,
      assetAmount: values[index],
      assetCode: edge.asset?.code ?? null,
      minMetric,
      maxMetric,
      encodeOpacity: true,
    });
    encodings.set(edge.id, {
      strokeWidth: encoded.strokeWidth,
      opacity: encoded.opacity ?? 1,
      tooltip: encoded.tooltip,
    });
  });

  return encodings;
}

export function buildFlowEdgeLegend(
  edges: readonly FlowEdgeWeightSource[],
  preferredMetric: FlowEdgeWeightMetric = "asset_amount",
  scale: FlowEdgeScale = "linear",
): FlowEdgeLegendSummary {
  const { metric, opsOnlyFallback } = resolveFlowEdgeMetric(edges, preferredMetric);
  const values = edges
    .map((edge) =>
      metric === "asset_amount" ? edgeAmountUnits(edge) : edge.operationCount,
    )
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

  const min = values.length > 0 ? Math.min(...values) : 0;
  const max = values.length > 0 ? Math.max(...values) : 0;
  const mid =
    scale === "log" && min >= 0 && max > min
      ? Math.sqrt(Math.max(1, min) * max)
      : (min + max) / 2;

  const assetCode =
    metric === "asset_amount"
      ? (edges.find((e) => e.asset?.code)?.asset?.code ?? null)
      : null;

  const fmt = (v: number) =>
    metric === "asset_amount"
      ? formatFlowAssetAmount(v, assetCode)
      : formatFlowOpCount(Math.round(v));

  const midStroke = encodeFlowEdgeWeight({
    metric,
    scale,
    opCount: mid,
    assetAmount: mid,
    minMetric: min,
    maxMetric: max,
  }).strokeWidth;

  return {
    metric,
    scale,
    opsOnlyFallback,
    modeLabel: opsOnlyFallback
      ? "Ops-only mode (amounts unavailable)"
      : metric === "asset_amount"
        ? "Scaled by asset amount"
        : "Scaled by operation count",
    scaleLabel: scale === "log" ? "Log scale" : "Linear scale",
    ticks: [
      { label: fmt(min), strokeWidth: FLOW_EDGE_STROKE_MIN },
      { label: fmt(mid), strokeWidth: Number(midStroke.toFixed(1)) },
      { label: fmt(max), strokeWidth: FLOW_EDGE_STROKE_MAX },
    ],
  };
}
