import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId } from "@testing-library/dom";
import { vi } from "vitest";
import { ComparisonPanel } from "./ComparisonPanel";

const { mockUseDashboard } = vi.hoisted(() => ({
  mockUseDashboard: vi.fn(),
}));

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: mockUseDashboard,
}));

describe("ComparisonPanel dual-period URL mode (#605)", () => {
  it("labels primary vs baseline windows cleanly and displays non-color-only delta badges", () => {
    mockUseDashboard.mockReturnValue({
      period: "7d",
      comparePeriod: null,
      baseline: "prev",
      baselineWarning: null,
      metric: "ops",
      data: {
        kpis: {
          totalOps: { kind: "operations", unit: "ops", value: 1_200 },
          sorobanShare: { kind: "share", unit: "percent", value: 48 },
          activeWallets: { kind: "entity_count", unit: "count", value: 300 },
        },
        timeseries: { totals: { operations: 1_200, transactions: 600 } },
      },
      comparisonData: {
        kpis: {
          totalOps: { kind: "operations", unit: "ops", value: 1_000 },
          sorobanShare: { kind: "share", unit: "percent", value: 40 },
          activeWallets: { kind: "entity_count", unit: "count", value: 250 },
        },
        timeseries: { totals: { operations: 1_000, transactions: 500 } },
      },
      comparisonLoading: false,
      comparisonError: null,
    });

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<ComparisonPanel />));
      const panel = getByTestId(container, "period-comparison-panel");
      expect(panel.textContent).toContain("Primary: 7 Days");
      expect(panel.textContent).toContain("Baseline: Previous 7 Days");
      expect(panel.textContent).toContain("+200");
      expect(panel.textContent).toContain("up");
    } finally {
      act(() => root.unmount());
    }
  });

  it("shows explicit validation warning when an unsupported baseline combo was in URL", () => {
    mockUseDashboard.mockReturnValue({
      period: "7d",
      comparePeriod: null,
      baseline: null,
      baselineWarning: 'Baseline "7d" matches primary window "7d" and cannot be compared against itself.',
      metric: "ops",
      data: undefined,
      comparisonData: undefined,
      comparisonLoading: false,
      comparisonError: null,
    });

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<ComparisonPanel />));
      expect(getByTestId(container, "baseline-validation-warning").textContent).toContain(
        "matches primary window",
      );
    } finally {
      act(() => root.unmount());
    }
  });
});
