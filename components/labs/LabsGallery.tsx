import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface LabsFixtureSeriesPoint {
  day: string;
  sorobanOpsPerWallet: number;
  medianResourceFeeStroops: number;
}

/** Deterministic fixture-only sample data so /labs never issues live BigQuery scans. */
export const LABS_SAMPLE_SERIES: LabsFixtureSeriesPoint[] = [
  { day: "Day 1", sorobanOpsPerWallet: 6.2, medianResourceFeeStroops: 14_200 },
  { day: "Day 2", sorobanOpsPerWallet: 7.4, medianResourceFeeStroops: 15_600 },
  { day: "Day 3", sorobanOpsPerWallet: 9.1, medianResourceFeeStroops: 18_100 },
  { day: "Day 4", sorobanOpsPerWallet: 8.5, medianResourceFeeStroops: 16_900 },
  { day: "Day 5", sorobanOpsPerWallet: 11.3, medianResourceFeeStroops: 21_400 },
  { day: "Day 6", sorobanOpsPerWallet: 12.8, medianResourceFeeStroops: 23_000 },
];

export function LabsGallery() {
  const maxOps = Math.max(
    1,
    ...LABS_SAMPLE_SERIES.map((pt) => pt.sorobanOpsPerWallet),
  );
  const polyPoints = LABS_SAMPLE_SERIES.map(
    (pt, i) =>
      `${(i / (LABS_SAMPLE_SERIES.length - 1)) * 280 + 10},${85 - (pt.sorobanOpsPerWallet / maxOps) * 70}`,
  ).join(" ");

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
          LumenMap Labs
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-white">
          Experimental charts gallery
        </h1>
        <Link
          href="/"
          className="inline-flex text-sm text-stellar-light underline-offset-2 hover:underline"
        >
          Back to dashboard
        </Link>
      </header>

      <div
        role="status"
        data-testid="labs-experimental-banner"
        className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/35 p-4 text-sm text-amber-100"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-50">
            Experimental preview — Fixture data only
          </p>
          <p className="text-xs leading-relaxed text-amber-200/90">
            Visualizations on this route are incubating prototypes backed strictly by local fixture samples. Metrics here have no production SLO and may change before graduating to the main dashboard.
          </p>
        </div>
      </div>

      <Card data-testid="labs-sample-chart">
        <CardHeader>
          <CardTitle>Soroban ops per wallet vs resource fee sample</CardTitle>
          <p className="text-xs text-zinc-400">
            Fixture seed · 6 UTC buckets · Non-production prototype
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <svg
            viewBox="0 0 300 95"
            className="h-32 w-full text-cyan-400"
            role="img"
            aria-label="Experimental fixture chart of Soroban operations per active wallet"
          >
            <polyline
              points={polyPoints}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="motion-reduce:transition-none"
            />
            {LABS_SAMPLE_SERIES.map((pt, i) => {
              const cx = (i / (LABS_SAMPLE_SERIES.length - 1)) * 280 + 10;
              const cy = 85 - (pt.sorobanOpsPerWallet / maxOps) * 70;
              return (
                <circle key={pt.day} cx={cx} cy={cy} r="3" fill="currentColor">
                  <title>{`${pt.day}: ${pt.sorobanOpsPerWallet} ops/wallet (${pt.medianResourceFeeStroops.toLocaleString("en-US")} stroops)`}</title>
                </circle>
              );
            })}
          </svg>
          <div className="grid grid-cols-2 gap-2 text-xs text-zinc-300 sm:grid-cols-3">
            {LABS_SAMPLE_SERIES.map((pt) => (
              <div
                key={pt.day}
                className="rounded border border-white/10 bg-white/[0.03] px-2.5 py-1.5"
              >
                <span className="text-zinc-500">{pt.day}: </span>
                <span className="font-mono text-white">
                  {pt.sorobanOpsPerWallet} ops/w
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
