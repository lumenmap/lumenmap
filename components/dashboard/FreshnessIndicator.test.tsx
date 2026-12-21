import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { getByTestId } from "@testing-library/dom";
import { FreshnessIndicator } from "./FreshnessIndicator";
import {
  FRESHNESS_FIXTURE_NOW,
  installFixtureClock,
  isoMinutesBeforeClock,
  restoreFixtureClock,
} from "@/tests/fixtures/clock";

const { mockUseDashboard } = vi.hoisted(() => ({
  mockUseDashboard: vi.fn(),
}));

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: mockUseDashboard,
}));

function dashboardState(overrides: Record<string, unknown> = {}) {
  return {
    data: {
      source: "hubble",
      sourceTimestamp: isoMinutesBeforeClock(12),
      end: "2026-06-15T23:59:59.999Z",
      isPeriodComplete: true,
      period: "1d",
      ...overrides,
    },
    isLoading: false,
    isError: false,
  };
}

describe("FreshnessIndicator", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    installFixtureClock(FRESHNESS_FIXTURE_NOW);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    restoreFixtureClock();
  });

  it("renders a relative label beside freshness after mount", () => {
    mockUseDashboard.mockReturnValue(dashboardState());

    act(() => {
      root.render(<FreshnessIndicator />);
    });

    const time = getByTestId(container, "freshness-relative-time");
    expect(time.textContent).toContain("12m ago");
    expect(time.getAttribute("title")).toBe(
      "Data through 2026-06-15 11:48 UTC",
    );
    expect(time.querySelector(".sr-only")?.textContent).toBe(
      "12m ago, 2026-06-15 11:48 UTC",
    );
  });

  it("exposes absolute UTC and relative phrasing to assistive tech for <1m", () => {
    mockUseDashboard.mockReturnValue(
      dashboardState({
        sourceTimestamp: isoMinutesBeforeClock(0.5),
      }),
    );

    act(() => {
      root.render(<FreshnessIndicator />);
    });

    const time = getByTestId(container, "freshness-relative-time");
    expect(time.textContent).toContain("<1m ago");
    expect(time.querySelector(".sr-only")?.textContent).toContain(
      "2026-06-15 11:59 UTC",
    );
  });

  it("uses a day bucket when the timestamp is older than 24 hours", () => {
    mockUseDashboard.mockReturnValue(
      dashboardState({
        sourceTimestamp: isoMinutesBeforeClock(26 * 60),
      }),
    );

    act(() => {
      root.render(<FreshnessIndicator />);
    });

    const time = getByTestId(container, "freshness-relative-time");
    expect(time.textContent).toContain("1d ago");
    expect(time.getAttribute("title")).toContain("UTC");
  });

  it("renders fixture freshness with a relative label", () => {
    mockUseDashboard.mockReturnValue(
      dashboardState({
        source: "fixture",
        fixture: true,
        sourceTimestamp: isoMinutesBeforeClock(5),
      }),
    );

    act(() => {
      root.render(<FreshnessIndicator />);
    });

    expect(container.textContent).toContain("Local fixture data");
    expect(getByTestId(container, "freshness-relative-time").textContent).toContain(
      "5m ago",
    );
  });

  it("does not emit a relative label during SSR", () => {
    mockUseDashboard.mockReturnValue(dashboardState());

    const html = renderToString(<FreshnessIndicator />);
    expect(html).toContain("2026-06-15 11:48 UTC");
    expect(html).not.toContain("12m ago");
  });
});
