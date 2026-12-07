import { Temporal } from "../../utils/time";
import type { Result } from "../../utils/types";
import { formatShortDate, parseDate } from "./calendarTime";

export const RepeatOption = {
  None: "none",
  Daily: "daily",
  Weekdays: "weekdays",
  Weekly: "weekly",
  MonthlyByDate: "monthly-date",
  MonthlyByWeekday: "monthly-weekday",
  Yearly: "yearly",
  /** A rule the form cannot express; it is kept as it is. */
  Custom: "custom",
} as const;

export type RepeatOption = (typeof RepeatOption)[keyof typeof RepeatOption];

export const RepeatEnd = {
  Never: "never",
  OnDate: "on-date",
  AfterCount: "after-count",
} as const;

export type RepeatEnd = (typeof RepeatEnd)[keyof typeof RepeatEnd];

/** RRULE weekday codes in Temporal's `dayOfWeek` order (Monday is 1). */
export const weekdayCodes = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

export type WeekdayCode = (typeof weekdayCodes)[number];

export const weekdayNames: Record<WeekdayCode, string> = {
  MO: "Mon",
  TU: "Tue",
  WE: "Wed",
  TH: "Thu",
  FR: "Fri",
  SA: "Sat",
  SU: "Sun",
};

const longWeekdayNames: Record<WeekdayCode, string> = {
  MO: "Monday",
  TU: "Tuesday",
  WE: "Wednesday",
  TH: "Thursday",
  FR: "Friday",
  SA: "Saturday",
  SU: "Sunday",
};

const workWeek: readonly WeekdayCode[] = ["MO", "TU", "WE", "TH", "FR"];

/** The repeat fields of the event form. Numbers stay strings while they are edited. */
export interface IRecurrenceDraft {
  repeat: RepeatOption;
  interval: string;
  weekdays: WeekdayCode[];
  ends: RepeatEnd;
  /** `YYYY-MM-DD`, the last day an occurrence may start. */
  until: string;
  count: string;
  /** The original rule when `repeat` is `Custom`. */
  customRule: string | null;
}

function isWeekdayCode(value: string): value is WeekdayCode {
  return (weekdayCodes as readonly string[]).includes(value);
}

export function weekdayOf(date: Temporal.PlainDate): WeekdayCode {
  return weekdayCodes[date.dayOfWeek - 1];
}

/** Which week of the month `date` falls in: 1 to 4, or -1 for the fifth (the last). */
export function weekOfMonth(date: Temporal.PlainDate): number {
  const week = Math.ceil(date.day / 7);
  return week > 4 ? -1 : week;
}

const ordinals: Record<string, string> = {
  "1": "1st",
  "2": "2nd",
  "3": "3rd",
  "4": "4th",
  "-1": "last",
};

function nthWeekdayLabel(week: number, code: WeekdayCode): string {
  return `the ${ordinals[String(week)] ?? `${week}th`} ${longWeekdayNames[code]}`;
}

/** The select label for an option, phrased against the event's start. */
export function repeatLabel(
  option: RepeatOption,
  start: Temporal.PlainDate,
): string {
  switch (option) {
    case RepeatOption.None:
      return "Does not repeat";
    case RepeatOption.Daily:
      return "Daily";
    case RepeatOption.Weekdays:
      return "Every weekday (Mon–Fri)";
    case RepeatOption.Weekly:
      return "Weekly";
    case RepeatOption.MonthlyByDate:
      return `Monthly on day ${start.day}`;
    case RepeatOption.MonthlyByWeekday:
      return `Monthly on ${nthWeekdayLabel(weekOfMonth(start), weekdayOf(start))}`;
    case RepeatOption.Yearly:
      return `Yearly on ${start.toLocaleString(undefined, { month: "long", day: "numeric" })}`;
    case RepeatOption.Custom:
      return "Custom rule";
  }
}

export function emptyRecurrence(start: Temporal.PlainDate): IRecurrenceDraft {
  return {
    repeat: RepeatOption.None,
    interval: "1",
    weekdays: [weekdayOf(start)],
    ends: RepeatEnd.Never,
    until: "",
    count: "10",
    customRule: null,
  };
}

function partsOf(rrule: string): Map<string, string> {
  return new Map(
    rrule.split(";").map((segment): [string, string] => {
      const [key, value = ""] = segment.split("=");
      return [key.toUpperCase(), value.toUpperCase()];
    }),
  );
}

function untilDate(
  until: string,
  allDay: boolean,
  timeZone: string,
): Temporal.PlainDate {
  const date = Temporal.PlainDate.from(
    `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}`,
  );
  if (allDay || !until.includes("T")) return date;
  const instant = Temporal.Instant.from(
    `${date}T${until.slice(9, 11)}:${until.slice(11, 13)}:${until.slice(13, 15)}Z`,
  );
  return instant.toZonedDateTimeISO(timeZone).toPlainDate();
}

/** Reads a stored rule back into form fields, or keeps it as `Custom` when the form cannot express it. */
export function recurrenceDraftOf(
  rrule: string | null,
  start: Temporal.PlainDate,
  allDay: boolean,
  timeZone: string,
): IRecurrenceDraft {
  const draft = emptyRecurrence(start);
  if (!rrule) return draft;
  const custom = { ...draft, repeat: RepeatOption.Custom, customRule: rrule };
  const parts = partsOf(rrule);
  const freq = parts.get("FREQ");
  const interval = parts.get("INTERVAL") ?? "1";
  const byDay = parts.get("BYDAY");
  const byMonthDay = parts.get("BYMONTHDAY");
  const known = new Set(["FREQ", "INTERVAL", "COUNT", "UNTIL", "BYDAY"]);
  if (byMonthDay === String(start.day)) known.add("BYMONTHDAY");
  if ([...parts.keys()].some((key) => !known.has(key))) return custom;

  const count = parts.get("COUNT");
  const until = parts.get("UNTIL");
  const ending = count
    ? { ends: RepeatEnd.AfterCount, count }
    : until
      ? {
          ends: RepeatEnd.OnDate,
          until: untilDate(until, allDay, timeZone).toString(),
        }
      : {};
  const base = { ...draft, interval, ...ending };

  if (freq === "DAILY" && !byDay)
    return { ...base, repeat: RepeatOption.Daily };
  if (freq === "YEARLY" && !byDay)
    return { ...base, repeat: RepeatOption.Yearly };
  if (freq === "MONTHLY" && !byDay)
    return { ...base, repeat: RepeatOption.MonthlyByDate };
  if (freq === "MONTHLY" && byDay) {
    const expected = `${weekOfMonth(start)}${weekdayOf(start)}`;
    return byDay === expected || byDay === `+${expected}`
      ? { ...base, repeat: RepeatOption.MonthlyByWeekday }
      : custom;
  }
  if (freq === "WEEKLY") {
    const days = byDay ? byDay.split(",") : [weekdayOf(start)];
    if (!days.every(isWeekdayCode)) return custom;
    if (interval === "1" && days.join(",") === workWeek.join(","))
      return { ...base, repeat: RepeatOption.Weekdays };
    return { ...base, repeat: RepeatOption.Weekly, weekdays: days };
  }
  return custom;
}

function wholeNumber(value: string, max: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= 1 && parsed <= max ? parsed : null;
}

function formatUntil(
  until: Temporal.PlainDate,
  allDay: boolean,
  timeZone: string,
): string {
  if (allDay) return until.toString().replaceAll("-", "");
  const lastMoment = until
    .add({ days: 1 })
    .toZonedDateTime(timeZone)
    .toInstant()
    .subtract({ seconds: 1 });
  return lastMoment
    .toString({ smallestUnit: "second" })
    .replaceAll("-", "")
    .replaceAll(":", "");
}

/** Builds the RRULE for `draft` against the series' start, or returns why it cannot. */
export function buildRecurrence(
  draft: IRecurrenceDraft,
  start: Temporal.PlainDate,
  allDay: boolean,
  timeZone: string,
): Result<string | null, string> {
  if (draft.repeat === RepeatOption.None) return [null, null];
  if (draft.repeat === RepeatOption.Custom) return [draft.customRule, null];

  const interval = wholeNumber(draft.interval, 999);
  if (!interval) return [null, "Repeat every must be a whole number from 1."];
  const parts: string[] = [];
  const freq = {
    [RepeatOption.Daily]: "DAILY",
    [RepeatOption.Weekdays]: "WEEKLY",
    [RepeatOption.Weekly]: "WEEKLY",
    [RepeatOption.MonthlyByDate]: "MONTHLY",
    [RepeatOption.MonthlyByWeekday]: "MONTHLY",
    [RepeatOption.Yearly]: "YEARLY",
  }[draft.repeat];
  parts.push(`FREQ=${freq}`);
  if (interval > 1 && draft.repeat !== RepeatOption.Weekdays)
    parts.push(`INTERVAL=${interval}`);

  if (draft.ends === RepeatEnd.AfterCount) {
    const count = wholeNumber(draft.count, 1000);
    if (!count) return [null, "Enter how many times it repeats, up to 1000."];
    parts.push(`COUNT=${count}`);
  } else if (draft.ends === RepeatEnd.OnDate) {
    const until = parseDate(draft.until);
    if (!until || Temporal.PlainDate.compare(until, start) < 0)
      return [null, "The repeat end date must be on or after the start."];
    parts.push(`UNTIL=${formatUntil(until, allDay, timeZone)}`);
  }

  const startDay = weekdayOf(start);
  if (draft.repeat === RepeatOption.Weekdays) {
    if (!workWeek.includes(startDay))
      return [null, "A weekday event must start on a weekday."];
    parts.push(`BYDAY=${workWeek.join(",")}`);
  }
  if (draft.repeat === RepeatOption.Weekly) {
    if (!draft.weekdays.includes(startDay))
      return [null, "Include the start day in the days it repeats on."];
    const days = weekdayCodes.filter((code) => draft.weekdays.includes(code));
    parts.push(`BYDAY=${days.join(",")}`);
  }
  if (draft.repeat === RepeatOption.MonthlyByWeekday)
    parts.push(`BYDAY=${weekOfMonth(start)}${startDay}`);
  return [parts.join(";"), null];
}

const units: Record<string, [string, string]> = {
  DAILY: ["Daily", "day"],
  WEEKLY: ["Weekly", "week"],
  MONTHLY: ["Monthly", "month"],
  YEARLY: ["Yearly", "year"],
};

/** A short summary such as "Every 2 weeks on Mon, Wed, 10 times". */
export function describeRecurrence(rrule: string): string {
  const parts = partsOf(rrule);
  const [single, unit] = units[parts.get("FREQ") ?? ""] ?? ["Repeats", ""];
  const interval = Number(parts.get("INTERVAL") ?? "1");
  const byDay = parts.get("BYDAY");
  let text = interval > 1 ? `Every ${interval} ${unit}s` : single;
  if (byDay === workWeek.join(",") && interval === 1) text = "Every weekday";
  else if (byDay) {
    const days = byDay.split(",");
    text += days.every(isWeekdayCode)
      ? ` on ${days.map((code) => weekdayNames[code]).join(", ")}`
      : days
          .map((day) => /^([+-]?\d+)([A-Z]{2})$/.exec(day))
          .map((match) =>
            match && isWeekdayCode(match[2])
              ? ` on ${nthWeekdayLabel(Number(match[1]), match[2])}`
              : "",
          )
          .join("");
  }
  const count = parts.get("COUNT");
  const until = parts.get("UNTIL");
  if (count) text += `, ${count} times`;
  if (until)
    text += `, until ${formatShortDate(
      Temporal.PlainDate.from(
        `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}`,
      ),
    )}`;
  return text;
}
