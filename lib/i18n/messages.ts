/**
 * Core dashboard chrome message catalog (#590).
 * Keeps English (`en`) as the default built-in locale with zero heavy runtime i18n dependencies.
 */

export const EN_MESSAGES = {
  "nav.overview": "Overview",
  "nav.treemap": "Treemap",
  "nav.flow": "Flow",
  "nav.corridors": "Corridors",
  "nav.methodology": "Metric methodology",
  "nav.backToDashboard": "Back to dashboard",

  "period.ariaLabel": "Time period",
  "period.custom": "Custom",
  "period.customTitle": "Select custom date range",
  "period.compareWith": "Compare with",
  "period.compareOff": "Off",

  "export.lightLabel": "Export as light",
  "export.lightTitle":
    "Render the PNG export on a light background instead of the app's dark theme. The app itself stays dark; only the exported file changes.",
  "export.png": "Export PNG",
  "export.csv": "Export CSV",
  "export.csvTitle": "Export structured data rows as CSV with metadata",
  "export.pdf": "Export PDF",
  "export.pdfTitle":
    "Export KPI row, chart title, and freshness as PDF (already a light/white page - the light toggle above only affects PNG)",
  "export.copyMarkdown": "Copy Markdown",
  "export.copyMarkdownAria": "Copy dashboard snapshot as Markdown",
  "export.copyMarkdownTitle":
    "Copy a Markdown summary of period, KPIs, top categories, and protocols",
  "export.copyHint": "Copies a Markdown snapshot for issue and grant reports",
  "export.copySuccess": "Markdown snapshot copied to clipboard",
  "export.copyFailed": "Could not copy Markdown. Try again or select text manually.",
  "export.svgMissing": "Treemap visualization not found for export.",
  "export.pngFailed": "Failed to export PNG. Please try again.",
  "export.csvFailed": "Failed to export CSV. Please try again.",
  "export.pdfLoading": "Charts are still loading. Wait for data before exporting PDF.",
  "export.pdfFailed": "Failed to export PDF. Please try again.",

  "errors.credentialsMissing.title": "Credentials Not Configured",
  "errors.credentialsMissing.message": "BigQuery credentials are not configured.",
  "errors.credentialsMissing.hint":
    "Set GOOGLE_APPLICATION_CREDENTIALS or GCP_SERVICE_ACCOUNT_KEY in your environment.",
  "errors.upstreamQueryFailed.title": "Query Failed",
  "errors.upstreamQueryFailed.message": "Failed to query upstream data source.",
  "errors.upstreamQueryFailed.hint":
    "The data source may be temporarily unavailable. Please try again.",
  "errors.limitExceeded.title": "Query Limit Exceeded",
  "errors.limitExceeded.message": "The query exceeded the configured cost limit.",
  "errors.limitExceeded.hint":
    "Try narrowing the time range or filters to reduce data usage.",
  "errors.internal.title": "Unexpected Error",
  "errors.internal.message": "An unexpected error occurred.",
  "errors.internal.hint": "Please try again later.",
  "errors.invalidRequest.title": "Invalid Request",
  "errors.invalidRequest.message": "The request parameters are invalid.",
  "errors.invalidRequest.hint": "Check your request parameters and try again.",
} as const;

export type MessageKey = keyof typeof EN_MESSAGES;
export type LocaleId = "en";
export type MessageCatalog = Record<MessageKey, string>;

export const DEFAULT_LOCALE: LocaleId = "en";

export const MESSAGE_CATALOGS: Record<LocaleId, MessageCatalog> = {
  en: EN_MESSAGES,
};

export const REQUIRED_MESSAGE_KEYS = Object.keys(EN_MESSAGES) as MessageKey[];

export function getMessage(
  key: MessageKey,
  locale: LocaleId = DEFAULT_LOCALE,
): string {
  const catalog = MESSAGE_CATALOGS[locale] ?? MESSAGE_CATALOGS.en;
  return catalog[key] ?? MESSAGE_CATALOGS.en[key];
}

export function findMissingMessageKeys(
  candidate: Partial<Record<string, string>>,
): MessageKey[] {
  return REQUIRED_MESSAGE_KEYS.filter((key) => {
    const val = candidate[key];
    return typeof val !== "string" || val.trim().length === 0;
  });
}
