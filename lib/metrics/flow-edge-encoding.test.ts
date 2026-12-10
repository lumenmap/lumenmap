import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildFlowEdgeLegend,
  encodeFlowEdges,
  resolveFlowEdgeMetric,
  type FlowEdgeWeightSource,
} from "./flow-edge-encoding";

const FIXTURE_EDGES: FlowEdgeWeightSource[] = [
  { id: "e1", operationCount: 2, amount: "100000000", asset: { code: "XLM" } },      // 10 XLM
  { id: "e2", operationCount: 25, amount: "1000000000", asset: { code: "XLM" } },    // 100 XLM
  { id: "e3", operationCount: 100, amount: "100000000000", asset: { code: "XLM" } }, // 10,000 XLM
];

describe("Flow edge thickness scale & legend helpers", () => {
  it("computes linear and log stroke width encodings with compressed midpoint under log", () => {
    const linear = encodeFlowEdges(FIXTURE_EDGES, "asset_amount", "linear");
    const log = encodeFlowEdges(FIXTURE_EDGES, "asset_amount", "log");

    assert.ok(linear.get("e1")!.strokeWidth < linear.get("e2")!.strokeWidth);
    assert.ok(linear.get("e2")!.strokeWidth < linear.get("e3")!.strokeWidth);
    assert.ok(log.get("e2")!.strokeWidth > linear.get("e2")!.strokeWidth);
  });

  it("soft-fails to ops-only mode when amounts are unavailable", () => {
    const opsOnly: FlowEdgeWeightSource[] = [
      { id: "a", operationCount: 5, amount: "0", amountComplete: false },
      { id: "b", operationCount: 50, amount: "0", amountComplete: false },
    ];
    const resolved = resolveFlowEdgeMetric(opsOnly);
    assert.equal(resolved.metric, "op_count");
    assert.equal(resolved.opsOnlyFallback, true);

    const legend = buildFlowEdgeLegend(opsOnly, "asset_amount", "log");
    assert.equal(legend.opsOnlyFallback, true);
    assert.ok(legend.modeLabel.includes("Ops-only mode"));
    assert.equal(legend.ticks.length, 3);
  });
});
