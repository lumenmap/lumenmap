import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getByLabelText, getByRole, getByTestId } from "@testing-library/dom";
import { vi } from "vitest";
import { CustomDateRangePicker } from "./CustomDateRangePicker";

describe("CustomDateRangePicker dry-run bytes gate", () => {
  it("shows warning when dry-run estimate exceeds limit, cancels without applying, and applies on confirm", async () => {
    const onApply = vi.fn();
    const onCancel = vi.fn();
    const onEstimateRange = vi.fn().mockResolvedValue({
      heavyRange: true,
      requiresConfirm: true,
      spanDays: 25,
      estimatedBytes: 2_500_000_000,
      softLimitBytes: 1_073_741_824,
      source: "bigquery_dry_run",
      warning:
        "Estimated BigQuery scan (2.33 GB) exceeds the configured soft limit (1.00 GB) for this 25-day custom range.",
    });

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => {
        root.render(
          <CustomDateRangePicker
            onApply={onApply}
            onCancel={onCancel}
            onEstimateRange={onEstimateRange}
          />,
        );
      });

      fireEvent.change(getByLabelText(container, "Start Date (UTC)"), {
        target: { value: "2026-09-01" },
      });
      fireEvent.change(getByLabelText(container, "End Date (UTC)"), {
        target: { value: "2026-09-25" },
      });

      await act(async () => {
        fireEvent.click(getByRole(container, "button", { name: "Apply" }));
      });

      expect(onEstimateRange).toHaveBeenCalledTimes(1);
      expect(onApply).not.toHaveBeenCalled();

      const warning = getByTestId(container, "dry-run-warning");
      expect(warning.textContent).toContain("2.33 GB");
      expect(warning.textContent).toContain("1.00 GB");

      // Cancel path does not execute heavy query
      act(() => {
        fireEvent.click(getByTestId(container, "dry-run-cancel"));
      });
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onApply).not.toHaveBeenCalled();

      // Re-submit and confirm runs query
      await act(async () => {
        fireEvent.click(getByRole(container, "button", { name: "Apply" }));
      });
      act(() => {
        fireEvent.click(getByTestId(container, "dry-run-confirm"));
      });
      expect(onApply).toHaveBeenCalledTimes(1);
    } finally {
      act(() => root.unmount());
    }
  });
});
