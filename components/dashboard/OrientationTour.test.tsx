import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getByTestId, queryByTestId } from "@testing-library/dom";
import { OrientationTour } from "./OrientationTour";

describe("OrientationTour (#603)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("auto-opens on first visit, advances through all 4 steps, persists seen, and can be restarted", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      await act(async () => {
        root.render(<OrientationTour />);
        await Promise.resolve();
      });

      const dialog = getByTestId(container, "orientation-tour-dialog");
      expect(dialog.textContent).toContain("Step 1 of 4");

      act(() => fireEvent.click(getByTestId(container, "tour-next")));
      expect(getByTestId(container, "orientation-tour-dialog").textContent).toContain("Step 2 of 4");

      act(() => fireEvent.click(getByTestId(container, "tour-next")));
      act(() => fireEvent.click(getByTestId(container, "tour-next")));
      expect(getByTestId(container, "orientation-tour-dialog").textContent).toContain("Step 4 of 4");

      // Finish dismisses and marks seen
      act(() => fireEvent.click(getByTestId(container, "tour-next")));
      expect(queryByTestId(container, "orientation-tour-dialog")).toBeNull();

      // Remount does not re-show automatically once seen
      await act(async () => {
        root.unmount();
      });
      const root2 = createRoot(container);
      await act(async () => {
        root2.render(<OrientationTour />);
        await Promise.resolve();
      });
      expect(queryByTestId(container, "orientation-tour-dialog")).toBeNull();

      // Clicking Tour button restarts from step 1
      act(() => fireEvent.click(getByTestId(container, "orientation-tour-trigger")));
      expect(getByTestId(container, "orientation-tour-dialog").textContent).toContain("Step 1 of 4");

      // Skip closes cleanly
      act(() => fireEvent.click(getByTestId(container, "tour-skip")));
      expect(queryByTestId(container, "orientation-tour-dialog")).toBeNull();

      act(() => root2.unmount());
    } finally {
      try {
        act(() => root.unmount());
      } catch {
        // already unmounted
      }
    }
  });
});
