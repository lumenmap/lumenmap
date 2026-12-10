export const ORIENTATION_TOUR_STORAGE_KEY = "lumenmap:orientation-tour-seen:v1";

export interface OrientationTourStep {
  id: "period" | "treemap" | "detail" | "export";
  title: string;
  body: string;
  targetHint: string;
}

export const ORIENTATION_TOUR_STEPS: OrientationTourStep[] = [
  {
    id: "period",
    title: "1. Choose your time window & network",
    body: "Start by selecting 1d, 7d, 30d, Month, or a custom UTC range. Every KPI and chart below updates to match.",
    targetHint: "Period selector (top right)",
  },
  {
    id: "treemap",
    title: "2. Explore the activity treemap",
    body: "Click categories or entities in the treemap to drill down from network categories into individual contracts and accounts.",
    targetHint: "Network treemap",
  },
  {
    id: "detail",
    title: "3. Inspect entity details & methodology",
    body: "Selecting any tile opens its Detail Panel with counterparty breakdowns, watchlist pin actions, and canonical methodology definitions.",
    targetHint: "Detail panel & /methodology",
  },
  {
    id: "export",
    title: "4. Export & share research snapshots",
    body: "Export PNG slides, CSV tables, PDF reports, or copy a Markdown summary for SCF grant reviews anytime.",
    targetHint: "Export & snapshot controls",
  },
];

export function readTourSeen(
  storage: Pick<Storage, "getItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null,
): boolean {
  if (!storage) return true;
  try {
    return storage.getItem(ORIENTATION_TOUR_STORAGE_KEY) === "seen";
  } catch {
    return true;
  }
}

export function writeTourSeen(
  seen: boolean,
  storage: Pick<Storage, "setItem" | "removeItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null,
): void {
  if (!storage) return;
  try {
    if (seen) storage.setItem(ORIENTATION_TOUR_STORAGE_KEY, "seen");
    else storage.removeItem(ORIENTATION_TOUR_STORAGE_KEY);
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}
