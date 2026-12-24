import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId, queryByTestId } from "@testing-library/dom";
import { WeekdayWeekendComparisonView } from "./WeekdayWeekendComparison";
import {
  computeWeekdayWeekendComparison,
  WEEKDAY_WEEKEND_FIXTURE,
} from "@/lib/metrics/weekday-weekend";

describe("WeekdayWeekendComparisonView (#674)", () => {
  it("renders dual weekday/weekend UTC comparison bars for a full-week fixture without a short-period note", () => {
    const summary = computeWeekdayWeekendComparison(WEEKDAY_WEEKEND_FIXTURE);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<WeekdayWeekendComparisonView summary={summary} unit="operations" />);
      });

      expect(getByTestId(container, "weekday-weekend-total-weekday").textContent).toContain(
        "4.7M",
      );
      expect(getByTestId(container, "weekday-weekend-total-weekend").textContent).toContain(
        "1.1M",
      );
      expect(getByTestId(container, "weekday-weekend-share-weekday").textContent).toBe("81.6%");
      expect(getByTestId(container, "weekday-weekend-share-weekend").textContent).toBe("18.4%");
      expect(queryByTestId(container, "weekday-weekend-coverage-note")).toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("shows a coverage note when the selected period is shorter than 7 UTC days", () => {
    const shortSummary = computeWeekdayWeekendComparison({
      start: "2026-01-08T00:00:00.000Z",
      end: "2026-01-09T23:59:59.999Z",
      timeseries: {
        granularity: "day",
        buckets: [
          { timestamp: "2026-01-08T00:00:00.000Z", label: "Thu", operations: 500, transactions: 200 },
          { timestamp: "2026-01-09T00:00:00.000Z", label: "Fri", operations: 700, transactions: 300 },
        ],
        totals: { operations: 1200, transactions: 500 },
      },
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(<WeekdayWeekendComparisonView summary={shortSummary} unit="transactions" />);
      });

      expect(getByTestId(container, "weekday-weekend-coverage-note").textContent).toContain(
        "2 UTC days",
      );
      expect(getByTestId(container, "weekday-weekend-total-weekday").textContent).toContain(
        "500 transactions",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
