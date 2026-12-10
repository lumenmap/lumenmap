import type { ErrorCode } from "@/lib/types";
import { getMessage, type LocaleId } from "@/lib/i18n/messages";

export interface ErrorCopy {
  title: string;
  message: string;
  hint?: string;
  showRetry: boolean;
}

export function getErrorCopy(code: ErrorCode, locale: LocaleId = "en"): ErrorCopy {
  switch (code) {
    case "CREDENTIALS_MISSING":
      return {
        title: getMessage("errors.credentialsMissing.title", locale),
        message: getMessage("errors.credentialsMissing.message", locale),
        hint: getMessage("errors.credentialsMissing.hint", locale),
        showRetry: false,
      };
    case "UPSTREAM_QUERY_FAILED":
      return {
        title: getMessage("errors.upstreamQueryFailed.title", locale),
        message: getMessage("errors.upstreamQueryFailed.message", locale),
        hint: getMessage("errors.upstreamQueryFailed.hint", locale),
        showRetry: true,
      };
    case "LIMIT_EXCEEDED":
      return {
        title: getMessage("errors.limitExceeded.title", locale),
        message: getMessage("errors.limitExceeded.message", locale),
        hint: getMessage("errors.limitExceeded.hint", locale),
        showRetry: false,
      };
    case "INTERNAL_ERROR":
      return {
        title: getMessage("errors.internal.title", locale),
        message: getMessage("errors.internal.message", locale),
        hint: getMessage("errors.internal.hint", locale),
        showRetry: true,
      };
    case "INVALID_PERIOD":
    case "INVALID_NETWORK":
    case "INVALID_DATA_SOURCE":
      return {
        title: getMessage("errors.invalidRequest.title", locale),
        message: getMessage("errors.invalidRequest.message", locale),
        hint: getMessage("errors.invalidRequest.hint", locale),
        showRetry: false,
      };
    default: {
      const _exhaustiveCheck: never = code;
      return {
        title: getMessage("errors.internal.title", locale),
        message: getMessage("errors.internal.message", locale),
        hint: getMessage("errors.internal.hint", locale),
        showRetry: true,
      };
    }
  }
}
