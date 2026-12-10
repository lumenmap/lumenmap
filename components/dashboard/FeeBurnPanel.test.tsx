import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId } from "@testing-library/dom";
import { FeeBurnPanelView } from "./FeeBurnPanel";
import type { FeePressure } from "@/lib/network-fee-pressure";

const feePressure: FeePressure = {
  period: "1d",
  granularity: "hour",
  source: "fixture",
  classic: [{ timestamp: "2026-10-01T00:00:00.000Z", stroops: 100 }],
  soroban: [{ timestamp: "2026-10-01T00:00:00.000Z", stroops: 20_000 }],
};

const buckets = [
  {
    timestamp: "2026-10-01T00:00:00.000Z",
    label: "00:00",
    operations: 1_000,
    transactions: 500,
    sorobanOperations: 200,
  },
];

describe("FeeBurnPanelView", () => {
  it("renders fixture XLM fee-burn totals, confidence badge, and links", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => {
        root.render(<FeeBurnPanelView feePressure={feePressure} buckets={buckets} />);
      });
      const panel = getByTestId(container, "xlm-fee-burn-panel");
      expect(getByTestId(container, "fee-burn-confidence-badge").textContent).toBe("Estimated");
      expect(getByTestId(container, "fee-burn-total").textContent).toContain("XLM");
      expect(panel.querySelector('a[href="/methodology#fee-burn-estimate"]')).not.toBeNull();
      expect(panel.querySelector('a[href="#network-fee-pressure"]')).not.toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });

  it("soft-fails cleanly when fee stats are missing without inventing columns", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => {
        root.render(<FeeBurnPanelView feePressure={null} buckets={buckets} />);
      });
      expect(getByTestId(container, "fee-burn-confidence-badge").textContent).toBe("Unavailable");
      expect(getByTestId(container, "fee-burn-unavailable").textContent).toContain("unavailable");
    } finally {
      act(() => root.unmount());
    }
  });
});
