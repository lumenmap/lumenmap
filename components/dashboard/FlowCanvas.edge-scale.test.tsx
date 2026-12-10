import { act } from "react";
import { createRoot } from "react-dom/client";
import { fireEvent, getByTestId } from "@testing-library/dom";
import { FlowCanvas } from "./FlowCanvas";
import type { FlowTableEdge, FlowTableNode } from "./FlowDataTable";

// Stub ResizeObserver for JSDOM
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

const NODES: FlowTableNode[] = [
  { id: "GSRC1", label: "Source A", category: "payments" },
  { id: "GDST1", label: "Dest B", category: "dex" },
  { id: "GDST2", label: "Dest C", category: "dex" },
];

const EDGES: FlowTableEdge[] = [
  { id: "e1", source: "GSRC1", destination: "GDST1", assetKey: "native", asset: { code: "XLM" }, amount: "100000000", operationCount: 1 },
  { id: "e2", source: "GSRC1", destination: "GDST2", assetKey: "native", asset: { code: "XLM" }, amount: "1000000000", operationCount: 20 },
  { id: "e3", source: "GDST1", destination: "GDST2", assetKey: "native", asset: { code: "XLM" }, amount: "100000000000", operationCount: 100 },
];

describe("FlowCanvas edge legend & scale toggle", () => {
  it("renders accessible edge thickness legend and updates link stroke widths when switching linear -> log", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => {
        root.render(<FlowCanvas nodes={NODES} edges={EDGES} />);
      });
      const legend = getByTestId(container, "flow-legend");
      expect(legend.textContent).toContain("Edge Thickness");
      expect(getByTestId(container, "flow-edge-mode-note").textContent).toContain("Scaled by asset amount");

      const midEdgeBefore = Number(
        container.querySelector('line[data-edge-id="e2"]')?.getAttribute("stroke-width"),
      );

      act(() => {
        fireEvent.click(getByTestId(container, "flow-edge-scale-log"));
      });

      const midEdgeAfter = Number(
        container.querySelector('line[data-edge-id="e2"]')?.getAttribute("stroke-width"),
      );
      expect(midEdgeAfter).toBeGreaterThan(midEdgeBefore);
      expect(getByTestId(container, "flow-edge-scale-log").getAttribute("aria-pressed")).toBe("true");
    } finally {
      act(() => root.unmount());
    }
  });
});
