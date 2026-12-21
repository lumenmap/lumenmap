import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getByTestId, queryByTestId } from "@testing-library/dom";
import { KpiCards } from "./KpiCards";
import { KPI_PINS_STORAGE_KEY } from "@/lib/kpi-pins";

const { mockUseDashboard } = vi.hoisted(() => ({
  mockUseDashboard: vi.fn(),
}));

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: mockUseDashboard,
}));

const loadedKpis = {
  sourceTimestamp: "2026-09-29T00:00:00Z",
  timeseries: {
    buckets: [
      {
        timestamp: "2026-09-28T00:00:00Z",
        label: "28",
        transactions: 2,
        operations: 3,
      },
      {
        timestamp: "2026-09-29T00:00:00Z",
        label: "29",
        transactions: 4,
        operations: 5,
      },
    ],
    totals: { transactions: 6, operations: 8 },
    granularity: "day" as const,
  },
  assetVolumes: [
    {
      asset: { type: "native" as const, code: "XLM" },
      amount: "16500",
      opCount: 10,
    },
  ],
  kpis: {
    totalOps: { kind: "operations", unit: "ops", value: 3 },
    sorobanShare: { kind: "share", unit: "percent", value: 0 },
    topCategory: "payments",
    activeContracts: { kind: "entity_count", unit: "count", value: 1 },
    activeWallets: { kind: "entity_count", unit: "count", value: 2 },
    activeDestinationAccounts: {
      kind: "entity_count",
      unit: "count",
      value: 0,
    },
  },
};

describe("KpiCards", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it.each([
    ["a null KPI", null],
    ["a null value", { kind: "entity_count", unit: "count", value: null }],
    ["a missing value", { kind: "entity_count", unit: "count" }],
  ])("renders Unavailable for %s", (_description, activeDestinationAccounts) => {
    mockUseDashboard.mockReturnValue({
      data: {
        sourceTimestamp: "2026-09-29T00:00:00Z",
        timeseries: { buckets: [] },
        kpis: {
          totalOps: { kind: "operations", unit: "ops", value: 3 },
          sorobanShare: { kind: "share", unit: "percent", value: 0 },
          topCategory: "payments",
          activeContracts: { kind: "entity_count", unit: "count", value: 1 },
          activeWallets: { kind: "entity_count", unit: "count", value: 2 },
          activeDestinationAccounts,
        },
      },
      isLoading: false,
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<KpiCards />);
      });

      expect(
        getByTestId(container, "kpi-value-activeDestinationAccounts")
          .textContent,
      ).toBe("Unavailable");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("renders zero as a numeric destination count", () => {
    mockUseDashboard.mockReturnValue({
      data: {
        sourceTimestamp: "2026-09-29T00:00:00Z",
        timeseries: { buckets: [] },
        kpis: {
          totalOps: { kind: "operations", unit: "ops", value: 3 },
          sorobanShare: { kind: "share", unit: "percent", value: 0 },
          topCategory: "payments",
          activeContracts: { kind: "entity_count", unit: "count", value: 1 },
          activeWallets: { kind: "entity_count", unit: "count", value: 2 },
          activeDestinationAccounts: {
            kind: "entity_count",
            unit: "count",
            value: 0,
          },
        },
      },
      isLoading: false,
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<KpiCards />);
      });

      expect(
        getByTestId(container, "kpi-value-activeDestinationAccounts")
          .textContent,
      ).toBe("0");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("pins tx and volume, persists the set, and reorders with buttons", () => {
    mockUseDashboard.mockReturnValue({
      data: loadedKpis,
      isLoading: false,
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<KpiCards />);
      });

      act(() => {
        fireEvent.click(getByTestId(container, "kpi-customize"));
      });
      act(() => {
        fireEvent.click(getByTestId(container, "kpi-pin-tx"));
      });
      act(() => {
        fireEvent.click(getByTestId(container, "kpi-pin-volume"));
      });

      expect(getByTestId(container, "kpi-value-tx").textContent).toBe("6");
      expect(getByTestId(container, "kpi-value-volume").textContent).toBe(
        "16.5K XLM",
      );
      expect(window.localStorage.getItem(KPI_PINS_STORAGE_KEY)).toContain("tx");
      expect(window.location.search).toContain("kpis=");

      const earlier = container.querySelector(
        '[aria-label="Move Total Transactions earlier"]',
      ) as HTMLButtonElement;
      act(() => {
        fireEvent.click(earlier);
      });
      const values = Array.from(
        container.querySelectorAll("[data-testid^='kpi-value-']"),
      ).map((node) => node.getAttribute("data-testid"));
      expect(values.indexOf("kpi-value-tx")).toBeLessThan(
        values.indexOf("kpi-value-activeDestinationAccounts"),
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("falls back to the default strip when every card is unpinned", () => {
    mockUseDashboard.mockReturnValue({
      data: loadedKpis,
      isLoading: false,
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<KpiCards />);
      });
      act(() => {
        fireEvent.click(getByTestId(container, "kpi-customize"));
      });
      for (const id of [
        "ops",
        "sorobanShare",
        "topCategory",
        "activeContracts",
        "activeWallets",
        "activeDestinationAccounts",
      ]) {
        act(() => {
          fireEvent.click(getByTestId(container, `kpi-pin-${id}`));
        });
      }

      expect(getByTestId(container, "kpi-value-totalOps").textContent).toBe(
        "3",
      );
      expect(
        getByTestId(container, "kpi-value-activeDestinationAccounts"),
      ).toBeTruthy();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("ignores invalid stored keys and restores defaults when storage is empty", () => {
    window.localStorage.setItem(
      KPI_PINS_STORAGE_KEY,
      JSON.stringify({ version: 1, pins: ["nope", "ops", "also-bad"] }),
    );
    mockUseDashboard.mockReturnValue({
      data: loadedKpis,
      isLoading: false,
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<KpiCards />);
      });
      expect(getByTestId(container, "kpi-value-totalOps").textContent).toBe(
        "3",
      );
      expect(queryByTestId(container, "kpi-value-sorobanShare")).toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }

    window.localStorage.clear();
    const restored = document.createElement("div");
    document.body.appendChild(restored);
    const restoredRoot = createRoot(restored);
    try {
      act(() => {
        restoredRoot.render(<KpiCards />);
      });
      expect(getByTestId(restored, "kpi-value-sorobanShare")).toBeTruthy();
      expect(
        restored.querySelector("[data-testid='kpi-strip']")?.className,
      ).toContain("min-w-0");
    } finally {
      act(() => restoredRoot.unmount());
      restored.remove();
    }
  });
});
