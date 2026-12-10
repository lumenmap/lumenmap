import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId } from "@testing-library/dom";
import { MethodologyVersionHistory } from "./MethodologyVersionHistory";
import { METHODOLOGY_VERSION } from "@/lib/metrics/methodology";

describe("MethodologyVersionHistory", () => {
  it("renders current version open and older versions collapsible with previous/current diffs", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<MethodologyVersionHistory />));
      const history = getByTestId(container, "methodology-version-history");
      expect(history.textContent).toContain(`v${METHODOLOGY_VERSION}`);
      expect(history.textContent).toContain("v2.1.0");
      expect(history.textContent).toContain("Previous rule");
      expect(history.textContent).toContain("Current rule");

      const currentDetails = getByTestId(container, `methodology-version-${METHODOLOGY_VERSION}`) as HTMLDetailsElement;
      const olderDetails = getByTestId(container, "methodology-version-2.1.0") as HTMLDetailsElement;
      expect(currentDetails.open).toBe(true);
      expect(olderDetails.open).toBe(false);
    } finally {
      act(() => root.unmount());
    }
  });
});
