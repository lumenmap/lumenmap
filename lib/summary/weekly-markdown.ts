export interface WeeklySummaryCategory {
  type_string: string;
  op_count: number;
  xlm_volume?: number;
}

export interface WeeklySummaryProtocol {
  name: string;
  op_count?: number;
  operations?: number;
}

export interface WeeklySummaryDataset {
  period?: string;
  start: string;
  end: string;
  source?: string;
  categories?: WeeklySummaryCategory[];
  transactionCategories?: Array<{ type_string: string; txn_count: number }>;
  protocols?: WeeklySummaryProtocol[] | { protocols?: WeeklySummaryProtocol[] };
  metricProvenance?: {
    operations?: {
      methodologyVersion?: string;
    };
  };
}

export interface WeeklySummaryOptions {
  methodologyVersion?: string;
  topCategoriesLimit?: number;
  topProtocolsLimit?: number;
  previousTotalOps?: number;
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

function formatDelta(current: number, previous?: number): string | null {
  if (typeof previous !== "number" || !Number.isFinite(previous) || previous <= 0) {
    return null;
  }
  const diff = current - previous;
  const pct = ((diff / previous) * 100).toFixed(1);
  const sign = diff >= 0 ? "+" : "";
  return `${sign}${formatNumber(diff)} (${sign}${pct}%)`;
}

export function buildWeeklySummaryMarkdown(
  dataset: WeeklySummaryDataset,
  options: WeeklySummaryOptions = {}
): string {
  const methodologyVersion =
    options.methodologyVersion ??
    dataset.metricProvenance?.operations?.methodologyVersion ??
    "1.0.0";
  const topCatLimit = options.topCategoriesLimit ?? 3;
  const topProtoLimit = options.topProtocolsLimit ?? 5;

  const categories = [...(dataset.categories ?? [])].sort(
    (a, b) => b.op_count - a.op_count
  );
  const totalOps = categories.reduce((sum, c) => sum + (c.op_count || 0), 0);
  const totalTxns = (dataset.transactionCategories ?? []).reduce(
    (sum, c) => sum + (c.txn_count || 0),
    0
  );

  const rawProtocols = Array.isArray(dataset.protocols)
    ? dataset.protocols
    : (dataset.protocols?.protocols ?? []);

  const protocols = [...rawProtocols]
    .map((p) => ({
      name: p.name,
      ops: p.op_count ?? p.operations ?? 0,
    }))
    .sort((a, b) => b.ops - a.ops)
    .slice(0, topProtoLimit);

  const deltaText = formatDelta(totalOps, options.previousTotalOps);
  const sourceLabel =
    dataset.source === "fixture" ? "fixture (sample data, no GCP)" : dataset.source ?? "live";

  const lines: string[] = [
    `# LumenMap Weekly Network Summary`,
    ``,
    `- **Period:** \`${dataset.start}\` to \`${dataset.end}\` (${dataset.period ?? "7d"})`,
    `- **Data source:** ${sourceLabel}`,
    `- **Methodology version:** \`${methodologyVersion}\``,
    ``,
    `## Key Metrics`,
    ``,
    `- **Total operations:** ${formatNumber(totalOps)}${deltaText ? ` (${deltaText} vs prior period)` : ""}`,
  ];

  if (totalTxns > 0) {
    lines.push(`- **Total transactions:** ${formatNumber(totalTxns)}`);
  }

  lines.push(``, `## Top Operation Categories`, ``);
  if (categories.length === 0) {
    lines.push(`- No category data available for this period.`);
  } else {
    for (const cat of categories.slice(0, topCatLimit)) {
      const share = totalOps > 0 ? ((cat.op_count / totalOps) * 100).toFixed(1) : "0.0";
      lines.push(`- \`${cat.type_string}\`: ${formatNumber(cat.op_count)} ops (${share}%)`);
    }
  }

  if (protocols.length > 0) {
    lines.push(``, `## Top Protocols`, ``);
    for (const proto of protocols) {
      lines.push(`- **${proto.name}**: ${formatNumber(proto.ops)} ops`);
    }
  }

  lines.push(``);
  return lines.join("\n");
}
