import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getByTestId } from "@testing-library/dom";
import { vi } from "vitest";
import { ExportControls } from "./ExportControls";

const { mockUseDashboard } = vi.hoisted(() => ({
  mockUseDashboard: vi.fn(),
}));

vi.mock("@/components/dashboard/DashboardProvider", () => ({
  useDashboard: mockUseDashboard,
}));

describe("ExportControls PNG presets", () => {
  it("renders accessible preset radios, reflects selected preset, and soft-fails when visualization is missing", async () => {
    mockUseDashboard.mockReturnValue({
      data: { period: "7d", source: "fixture", kpis: {} },
      period: "7d",
      treemapView: "events",
      isLoading: false,
      isFetching: false,
    });

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => {
        root.render(<ExportControls />);
      });
      const socialRadio = getByTestId(container, "png-preset-social") as HTMLInputElement;
      const slideRadio = getByTestId(container, "png-preset-slide") as HTMLInputElement;
      const fullHdRadio = getByTestId(container, "png-preset-full-hd") as HTMLInputElement;

      expect(slideRadio.checked).toBe(true);
      act(() => {
        fireEvent.click(socialRadio);
      });
      expect(socialRadio.checked).toBe(true);
      act(() => {
        fireEvent.click(fullHdRadio);
      });
      expect(fullHdRadio.checked).toBe(true);

      // Soft-fail cleanly with inline accessible alert when SVG missing
      await act(async () => {
        fireEvent.click(getByTestId(container, "export-png-button"));
      });
      expect(getByTestId(container, "png-export-error").textContent).toContain("not found");
    } finally {
      act(() => root.unmount());
    }
  });
});
