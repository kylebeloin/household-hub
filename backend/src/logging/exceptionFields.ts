import type { LogFields } from "./ILogger";
import { sanitizeString } from "./sanitize";

/**
 * OpenTelemetry `exception.*` attributes for a thrown value. Only the error's
 * own `code` is kept: PostgreSQL's `detail` and `where` can echo row values.
 */
export function exceptionFields(error: unknown): LogFields {
  if (!(error instanceof Error)) {
    return {
      "exception.type": typeof error,
      "exception.message": sanitizeString(String(error), 500),
    };
  }
  const code = (error as { code?: unknown }).code;
  return {
    "exception.type": error.name,
    "exception.message": sanitizeString(error.message, 1000),
    ...(error.stack && {
      "exception.stacktrace": sanitizeString(error.stack, 4000),
    }),
    ...(typeof code === "string" && { "error.code": code }),
  };
}
