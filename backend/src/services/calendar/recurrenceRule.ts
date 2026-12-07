import { tryCatch } from "../../utils/tryCatch";

/** The RRULE parts accepted, in the order they are written back. */
const partOrder = [
  "FREQ",
  "INTERVAL",
  "COUNT",
  "UNTIL",
  "BYMONTH",
  "BYMONTHDAY",
  "BYDAY",
  "BYSETPOS",
  "WKST",
] as const;

export type RecurrencePart = (typeof partOrder)[number];
export type RecurrenceParts = Map<RecurrencePart, string>;

const weekday = "(?:MO|TU|WE|TH|FR|SA|SU)";
const list = (item: string) => new RegExp(`^${item}(?:,${item})*$`);

const patterns: Record<RecurrencePart, RegExp> = {
  FREQ: /^(?:DAILY|WEEKLY|MONTHLY|YEARLY)$/,
  INTERVAL: /^[1-9][0-9]{0,2}$/,
  COUNT: /^(?:[1-9][0-9]{0,2}|1000)$/,
  UNTIL: /^[0-9]{8}(?:T[0-9]{6}Z)?$/,
  BYMONTH: list("(?:[1-9]|1[0-2])"),
  BYMONTHDAY: list("-?(?:[1-9]|[12][0-9]|3[01])"),
  BYDAY: list(`(?:[+-]?(?:[1-9]|[1-4][0-9]|5[0-3]))?${weekday}`),
  BYSETPOS: list("-?(?:[1-9]|[1-9][0-9]|[12][0-9]{2}|3[0-5][0-9]|36[0-6])"),
  WKST: new RegExp(`^${weekday}$`),
};

function isPart(key: string): key is RecurrencePart {
  return (partOrder as readonly string[]).includes(key);
}

function isValidUntil(value: string): boolean {
  const [, error] = tryCatch(() =>
    Temporal.PlainDate.from(
      `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`,
    ),
  );
  return !error;
}

/** Parses the supported RRULE subset; `null` when anything is unknown, repeated or malformed. */
export function parseRecurrenceRule(text: string): RecurrenceParts | null {
  const parts: RecurrenceParts = new Map();
  for (const segment of text.toUpperCase().split(";")) {
    const [key, value, extra] = segment.split("=");
    if (extra !== undefined || value === undefined || !isPart(key)) return null;
    if (parts.has(key) || !patterns[key].test(value)) return null;
    parts.set(key, value);
  }
  const freq = parts.get("FREQ");
  if (!freq || (parts.has("COUNT") && parts.has("UNTIL"))) return null;
  const until = parts.get("UNTIL");
  if (until && !isValidUntil(until)) return null;
  // Numbered weekdays ("-1FR") only mean something within a month or year.
  if (
    /[0-9]/.test(parts.get("BYDAY") ?? "") &&
    freq !== "MONTHLY" &&
    freq !== "YEARLY"
  ) {
    return null;
  }
  return parts;
}

export function formatRecurrenceRule(parts: RecurrenceParts): string {
  return partOrder
    .filter((key) => parts.has(key))
    .map((key) => `${key}=${parts.get(key)}`)
    .join(";");
}
