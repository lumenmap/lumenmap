import { z } from "zod";
import { PUBLIC_VALIDATION_ERROR } from "./validate-activity-response";

/**
 * Public JSON error envelope used by versioned routes.
 * Matches `ApiErrorResponse` and runtime handlers (`code`, `message`, optional `supported`).
 */
export const apiErrorSchema = z
  .object({
    code: z.string().min(1),
    message: z.string().min(1),
    supported: z.array(z.string().min(1)).optional(),
  })
  .passthrough();

/** 429 body produced by `rateLimitExceededResponse`. */
export const rateLimitErrorSchema = z.object({
  code: z.literal("RATE_LIMITED"),
  message: z.string().min(1),
  retryAfterSeconds: z.number().int().min(1),
});

/**
 * Activity validation failures use `publicValidationErrorBody()`, which is
 * `{ error }` rather than the `{ code, message }` envelope.
 */
export const publicActivityValidationErrorSchema = z.object({
  error: z.literal(PUBLIC_VALIDATION_ERROR),
});

/** Protocol-health validation failures still use the public `{ code, message }` envelope. */
export const publicProtocolHealthValidationErrorSchema = z.object({
  code: z.literal("INTERNAL_ERROR"),
  message: z.literal("Protocol health response failed validation"),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
export type RateLimitError = z.infer<typeof rateLimitErrorSchema>;
export type PublicActivityValidationError = z.infer<
  typeof publicActivityValidationErrorSchema
>;
