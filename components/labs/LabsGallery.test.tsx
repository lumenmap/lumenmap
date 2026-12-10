import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId } from "@testing-library/dom";
import { LabsGallery } from "./LabsGallery";

describe("LabsGallery", () => {
  it("renders experimental banner and sample fixture chart", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<LabsGallery />));
      const banner = getByTestId(container, "labs-experimental-banner");
      expect(banner.textContent).toContain("Experimental");
      expect(banner.textContent).toContain("Fixture data only");
      const chart = getByTestId(container, "labs-sample-chart");
      expect(chart.querySelector("svg[role='img']")).not.toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });
});
