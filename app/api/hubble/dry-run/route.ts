import { NextResponse } from "next/server";
import { estimateCustomRangeDryRun } from "@/lib/hubble/dry-run-estimate";
import { enforceRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request, "v1");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const startRaw = searchParams.get("start");
  const endRaw = searchParams.get("end");
  if (!startRaw || !endRaw) {
    return NextResponse.json(
      { code: "INVALID_RANGE", message: "start and end ISO timestamps are required." },
      { status: 400 },
    );
  }

  const start = new Date(startRaw);
  const end = new Date(endRaw);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return NextResponse.json(
      { code: "INVALID_RANGE", message: "Invalid start or end timestamp." },
      { status: 400 },
    );
  }

  const estimate = await estimateCustomRangeDryRun({ start, end });
  return NextResponse.json(estimate, {
    headers: { "Cache-Control": "no-store" },
  });
}
