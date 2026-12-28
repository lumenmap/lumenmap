/**
 * Reduced-data mode (issue #702).
 *
 * On a slow or metered connection the dashboard can skip its secondary charts
 * and keep only the primary research path: KPIs, the treemap, and error
 * states. The mode is resolved from, in order of precedence:
 *
 * 1. the `data` URL parameter (`reduced` or `full`), so a link can carry it;
 * 2. the preference saved in localStorage by the toggle;
 * 3. the browser hint: `navigator.connection.saveData` or the
 *    `prefers-reduced-data: reduce` media query.
 */

export const REDUCED_DATA_URL_PARAM = "data";
export const REDUCED_DATA_STORAGE_KEY = "lumenmap:reduced-data:v1";
export const REDUCED_DATA_MEDIA_QUERY = "(prefers-reduced-data: reduce)";

export type ReducedDataPreference = "reduced" | "full";
export type ReducedDataSource = "url" | "storage" | "hint" | "default";

export interface ReducedDataResolution {
  reduced: boolean;
  source: ReducedDataSource;
}

/** Strictly parse a stored or URL value; anything else is "no preference". */
export function parseReducedDataPreference(
  value: string | null | undefined,
): ReducedDataPreference | null {
  return value === "reduced" || value === "full" ? value : null;
}

export function resolveReducedData(input: {
  urlValue?: string | null;
  storedValue?: string | null;
  /** Browser asked for less data (Save-Data or prefers-reduced-data). */
  hint?: boolean;
}): ReducedDataResolution {
  const fromUrl = parseReducedDataPreference(input.urlValue);
  if (fromUrl) return { reduced: fromUrl === "reduced", source: "url" };

  const fromStorage = parseReducedDataPreference(input.storedValue);
  if (fromStorage) {
    return { reduced: fromStorage === "reduced", source: "storage" };
  }

  if (input.hint) return { reduced: true, source: "hint" };
  return { reduced: false, source: "default" };
}

/**
 * Next query string after the user picks a preference. Every other parameter
 * is preserved. `full` is only written when it has to override the browser
 * hint; otherwise the parameter is dropped so default URLs stay clean.
 */
export function writeReducedDataSearch(
  currentSearch: string,
  preference: ReducedDataPreference,
  hint: boolean,
): string {
  const params = new URLSearchParams(currentSearch.replace(/^\?/, ""));
  if (preference === "reduced") {
    params.set(REDUCED_DATA_URL_PARAM, "reduced");
  } else if (hint) {
    params.set(REDUCED_DATA_URL_PARAM, "full");
  } else {
    params.delete(REDUCED_DATA_URL_PARAM);
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

interface HintEnvironment {
  navigator?: { connection?: { saveData?: boolean } | null } | null;
  matchMedia?: ((query: string) => { matches: boolean }) | null;
}

/** True when the browser signals that the user wants to save data. */
export function detectReducedDataHint(env: HintEnvironment): boolean {
  if (env.navigator?.connection?.saveData === true) return true;
  try {
    return env.matchMedia?.(REDUCED_DATA_MEDIA_QUERY).matches === true;
  } catch {
    return false;
  }
}
