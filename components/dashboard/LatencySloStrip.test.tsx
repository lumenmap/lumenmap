import { act } from "react";
import { createRoot } from "react-dom/client";
import { getByTestId, queryByTestId } from "@testing-library/dom";
import { LatencySloStripView } from "./LatencySloStrip";
import type { LatencySloSnapshot } from "@/lib/telemetry/latency-slo";

describe("LatencySloStripView", () => {
  it("renders p50/p95 route metrics and SLO pass/breach indicators", () => {
    const snapshot: LatencySloSnapshot = {
      enabled: true,
      windowSize: 200,
      routes: [
        { route: "/api/v1/activity", count: 12, p50Ms: 90, p95Ms: 240, targetP95Ms: 1500, withinSlo: true },
        { route: "/api/v1/flow", count: 5, p50Ms: 700, p95Ms: 2100, targetP95Ms: 1800, withinSlo: false },
      ],
    };

    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() => root.render(<LatencySloStripView snapshot={snapshot} />));
      const strip = getByTestId(container, "latency-slo-strip");
      expect(strip.textContent).toContain("p50 90ms");
      expect(strip.textContent).toContain("p95 240ms");
      expect(strip.textContent).toContain("> 1800ms");
    } finally {
      act(() => root.unmount());
    }
  });

  it("hides cleanly when disabled", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    try {
      act(() =>
        root.render(<LatencySloStripView snapshot={{ enabled: false, windowSize: 200, routes: [] }} />),
      );
      expect(queryByTestId(container, "latency-slo-strip")).toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });
});
