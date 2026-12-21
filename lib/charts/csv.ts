import type { ActivityKpis } from "@/lib/types";
import { METHODOLOGY_VERSION } from "@/lib/metrics/methodology";
import { CATEGORY_IDS, type CategoryShareSeries } from "./category-share";

type Bounds = Pick<CategoryShareSeries,"period"|"start"|"end">;
function row(...values: (string|number|boolean)[]) {
  return values.map(value => {
    const guard = typeof value === "string" && /^\s*[=+@-]/.test(value);
    return '"' + (guard ? "'" : "") + String(value).replaceAll('"','""') + '"';
  }).join(",") + "\r\n";
}
function metadata(data: Bounds) {
  return row("# period",data.period,"start_utc",data.start,"end_utc",data.end,"methodology",METHODOLOGY_VERSION);
}
export function kpiCsv(data: Bounds & { kpis: ActivityKpis }) {
  const k = data.kpis;
  return metadata(data) + row("totalOps","sorobanSharePercent","topCategory","activeContracts","activeWallets","activeDestinationAccounts")
    + row(k.totalOps.value,k.sorobanShare.value,k.topCategory,k.activeContracts.value,k.activeWallets.value,k.activeDestinationAccounts.value);
}
export function shareCsv(data: CategoryShareSeries) {
  return metadata(data) + row("start_utc","end_utc","partial","total",...CATEGORY_IDS.map(id=>id+"_percent"))
    + data.buckets.map(b=>row(b.bucketStart,b.bucketEnd,b.partial,b.total,...CATEGORY_IDS.map(id=>b.total ? b.categories[id]*100/b.total : 0))).join("");
}
