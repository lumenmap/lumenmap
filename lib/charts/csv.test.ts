import test from "node:test";
import assert from "node:assert/strict";
import { kpiCsv, shareCsv } from "./csv";
import type { ActivityKpis } from "@/lib/types";
import { CATEGORY_IDS, type CategoryShareBucket } from "./category-share";
const bounds = {period:"1d",start:"2026-01-01T00:00:00Z",end:"2026-01-02T00:00:00Z"} as const;
test("KPI order, bounds, escaping and formula safety",()=>{
  const metric = {value:2};
  const csv=kpiCsv({...bounds,kpis:{totalOps:metric,sorobanShare:metric,topCategory:'=a,"b"',activeContracts:metric,activeWallets:metric,activeDestinationAccounts:metric} as ActivityKpis});
  assert.ok(csv.includes(bounds.start) && csv.includes(bounds.end));
  assert.equal(csv.split("\r\n")[2], '"2","2","\'=a,""b""","2","2","2"');
});
test("shares use stable category order and finite empty values",()=>{
  const categories=Object.fromEntries(CATEGORY_IDS.map(id=>[id,1])) as CategoryShareBucket["categories"];
  const bucket={bucketStart:bounds.start,bucketEnd:bounds.end,partial:false,total:8,categories};
  const csv=shareCsv({...bounds,granularity:"hour",timezone:"UTC",legend:[],buckets:[bucket,{...bucket,total:0}]});
  assert.match(csv,/"soroban_percent","payments_percent"/);
  assert.match(csv,/"12.5"/);
  assert.doesNotMatch(csv,/NaN|Infinity/);
});
