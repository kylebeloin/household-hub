import type { LogFields } from "./ILogger";

const maxStringLength = 2000;
const maxDepth = 4;
const maxEntries = 50;
const sensitiveKey =
  /pass(word)?|secret|token|cookie|authorization|credential|api[-_]?key|private[-_]?key/i;
const urlCredentials = /\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi;

/** Removes credentials from URLs and bounds the length. */
export function sanitizeString(value: string, limit = maxStringLength): string {
  const scrubbed = value
    .replace(/\b(?:https?|postgres(?:ql)?):\/\/[^\s"'<>]+/gi, "[redacted]")
    .replace(urlCredentials, "$1[redacted]@");
  return scrubbed.length > limit
    ? `${scrubbed.slice(0, limit)}…[truncated]`
    : scrubbed;
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return sanitizeString(value);
  if (
    value === null ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) {
    return {
      type: value.name,
      message: sanitizeString(value.message, 500),
    };
  }
  if (typeof value !== "object") return undefined;
  if (depth >= maxDepth) return "[truncated]";
  if (Array.isArray(value)) {
    return value
      .slice(0, maxEntries)
      .map((item) => sanitizeValue(item, depth + 1));
  }
  return sanitizeFields(value as LogFields, depth + 1);
}

/**
 * Redacts values under sensitive keys, bounds strings, arrays and depth, and
 * drops values JSON cannot represent. A safety net: callers still choose
 * fields from an allowlist rather than logging whole objects.
 */
export function sanitizeFields(
  fields: LogFields,
  depth = 0,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields).slice(0, maxEntries)) {
    if (sensitiveKey.test(key)) {
      result[key] = "[redacted]";
      continue;
    }
    const clean = sanitizeValue(value, depth);
    if (clean !== undefined) result[key] = clean;
  }
  return result;
}
