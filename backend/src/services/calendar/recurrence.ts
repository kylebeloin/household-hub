import { RRule } from "rrule";
import type {
  CalendarEvent,
  CalendarEventInput,
  CalendarEventOccurrence,
  ICalendarEventSeries,
  OccurrenceInput,
} from "../../models/calendar";
import type { ICalendarEventCut } from "../../repositories/calendar";
import type { Result } from "../../utils/types";
import { InvalidRecurrenceError } from "./errors";
import { formatRecurrenceRule, parseRecurrenceRule } from "./recurrenceRule";

const dayMs = 86_400_000;
/** Past this many occurrences a bounded series is stored as open-ended for range filtering. */
const maxCountedOccurrences = 5000;

type Schedule = (
  | { allDay: false; startsAt: string; endsAt: string }
  | { allDay: true; startDate: string; endDate: string }
) & { timezone: string; rrule: string };

/**
 * rrule has no reliable zone support, so it is fed "floating" dates: the
 * wall-clock time in the event's zone stored in a Date's UTC fields.
 */
interface ITiming {
  schedule: Schedule;
  rule: RRule;
  dtstart: Date;
  /** Exact milliseconds for timed events, whole days for all-day ones. */
  length: number;
}

const iso = (ms: number) => new Date(ms).toISOString();
const isDateKey = (key: string) => key.length === 10;

function floating(dateTime: Temporal.PlainDateTime): Date {
  return new Date(
    Date.UTC(
      dateTime.year,
      dateTime.month - 1,
      dateTime.day,
      dateTime.hour,
      dateTime.minute,
      dateTime.second,
      dateTime.millisecond,
    ),
  );
}

function wallClock(date: Date): Temporal.PlainDateTime {
  return new Temporal.PlainDateTime(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds(),
  );
}

function floatingAt(ms: number, timezone: string): Date {
  return floating(
    Temporal.Instant.fromEpochMilliseconds(ms)
      .toZonedDateTimeISO(timezone)
      .toPlainDateTime(),
  );
}

function floatingDate(date: string): Date {
  return floating(Temporal.PlainDate.from(date).toPlainDateTime());
}

function midnight(date: string, timezone: string): number {
  return Temporal.PlainDate.from(date).toZonedDateTime(timezone)
    .epochMilliseconds;
}

/** A wall-clock time skipped by a DST change moves forward; a repeated one takes the first. */
function instantOf(date: Date, timezone: string): number {
  return wallClock(date).toZonedDateTime(timezone, {
    disambiguation: "compatible",
  }).epochMilliseconds;
}

function scheduleOf(
  event: CalendarEvent | CalendarEventInput,
): Schedule | null {
  if (!event.rrule || !event.timezone) return null;
  const { timezone, rrule } = event;
  return event.allDay
    ? {
        allDay: true,
        startDate: event.startDate,
        endDate: event.endDate,
        timezone,
        rrule,
      }
    : {
        allDay: false,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        timezone,
        rrule,
      };
}

function timingOf(schedule: Schedule): ITiming {
  const dtstart = schedule.allDay
    ? floatingDate(schedule.startDate)
    : floatingAt(Date.parse(schedule.startsAt), schedule.timezone);
  const length = schedule.allDay
    ? Temporal.PlainDate.from(schedule.startDate).until(schedule.endDate).days
    : Date.parse(schedule.endsAt) - Date.parse(schedule.startsAt);
  const options = RRule.parseString(schedule.rrule);
  if (options.until && !schedule.allDay) {
    options.until = floatingAt(options.until.getTime(), schedule.timezone);
  }
  return {
    schedule,
    length,
    dtstart,
    rule: new RRule({ ...options, dtstart }),
  };
}

function endOf(timing: ITiming, start: Date): number {
  const { schedule } = timing;
  if (!schedule.allDay)
    return instantOf(start, schedule.timezone) + timing.length;
  const end = wallClock(start).toPlainDate().add({ days: timing.length });
  return midnight(end.toString(), schedule.timezone);
}

function occurrenceAt(
  event: CalendarEvent,
  timing: ITiming,
  start: Date,
): CalendarEventOccurrence {
  if (event.allDay) {
    const date = wallClock(start).toPlainDate();
    return {
      ...event,
      originalStart: date.toString(),
      startDate: date.toString(),
      endDate: date.add({ days: timing.length }).toString(),
    };
  }
  const ms = instantOf(start, event.timezone);
  return {
    ...event,
    originalStart: iso(ms),
    startsAt: iso(ms),
    endsAt: iso(ms + timing.length),
  };
}

/** The rule's own start for the occurrence identified by `key`, if there is one. */
function findStart(
  event: CalendarEvent,
  timing: ITiming,
  key: string,
): Date | null {
  if (event.allDay !== isDateKey(key)) return null;
  const center = event.allDay
    ? floatingDate(key)
    : floatingAt(Date.parse(key), event.timezone);
  const nearby = timing.rule.between(
    new Date(center.getTime() - 2 * dayMs),
    new Date(center.getTime() + 2 * dayMs),
    true,
  );
  return (
    nearby.find(
      (start) => occurrenceAt(event, timing, start).originalStart === key,
    ) ?? null
  );
}

function bounds(occurrence: CalendarEventOccurrence): [number, number] {
  return occurrence.allDay
    ? [
        midnight(occurrence.startDate, occurrence.timezone),
        midnight(occurrence.endDate, occurrence.timezone),
      ]
    : [Date.parse(occurrence.startsAt), Date.parse(occurrence.endsAt)];
}

export function applyOverride(
  occurrence: CalendarEventOccurrence,
  override: OccurrenceInput,
): CalendarEventOccurrence {
  const fields = { title: override.title, location: override.location ?? null };
  if (occurrence.allDay && override.allDay) {
    return {
      ...occurrence,
      ...fields,
      startDate: override.startDate,
      endDate: override.endDate,
    };
  }
  if (!occurrence.allDay && !override.allDay) {
    return {
      ...occurrence,
      ...fields,
      startsAt: override.startsAt,
      endsAt: override.endsAt,
    };
  }
  return occurrence;
}

/**
 * Checks that a recurring input starts on its rule's first occurrence and
 * returns when its last occurrence ends, or `null` when it never ends.
 */
export function recurrenceEnd(
  input: CalendarEventInput,
): Result<string | null, InvalidRecurrenceError> {
  if (!input.rrule) return [null, null];
  const schedule = scheduleOf(input);
  if (!schedule) return [null, new InvalidRecurrenceError()];
  const timing = timingOf(schedule);
  const first = timing.rule.after(timing.dtstart, true);
  if (first?.getTime() !== timing.dtstart.getTime()) {
    return [null, new InvalidRecurrenceError()];
  }
  const { count, until } = timing.rule.origOptions;
  if (!count && !until) return [null, null];
  let last = first;
  let open = false;
  timing.rule.all((date, index) => {
    if (index >= maxCountedOccurrences) {
      open = true;
      return false;
    }
    last = date;
    return true;
  });
  return [open ? null : iso(endOf(timing, last)), null];
}

/** The occurrence of `event` identified by `key`, before any exception; `null` if it has none. */
export function occurrenceOf(
  event: CalendarEvent,
  key: string,
): CalendarEventOccurrence | null {
  const schedule = scheduleOf(event);
  if (!schedule) return null;
  const timing = timingOf(schedule);
  const start = findStart(event, timing, key);
  return start ? occurrenceAt(event, timing, start) : null;
}

/** Ends a series just before the occurrence `key`; `null` when `key` is its first occurrence. */
export function cutBefore(
  event: CalendarEvent,
  key: string,
): ICalendarEventCut | null {
  const schedule = scheduleOf(event);
  const parts = schedule && parseRecurrenceRule(schedule.rrule);
  if (!schedule || !parts) return null;
  const timing = timingOf(schedule);
  const start = findStart(event, timing, key);
  const previous = start && timing.rule.before(start, false);
  if (!previous) return null;
  parts.delete("COUNT");
  parts.set(
    "UNTIL",
    schedule.allDay
      ? wallClock(previous).toPlainDate().toString().replaceAll("-", "")
      : iso(instantOf(previous, schedule.timezone))
          .replace(/\.[0-9]{3}/, "")
          .replace(/[-:]/g, ""),
  );
  return {
    fromOriginalStart: key,
    rrule: formatRecurrenceRule(parts),
    recurrenceUntil: iso(endOf(timing, previous)),
  };
}

function expand(
  { event, exceptions }: ICalendarEventSeries,
  from: number,
  to: number,
): CalendarEventOccurrence[] {
  const schedule = scheduleOf(event);
  if (!schedule) {
    return [
      {
        ...event,
        originalStart: event.allDay ? event.startDate : event.startsAt,
      },
    ];
  }
  const timing = timingOf(schedule);
  const length = event.allDay ? timing.length * dayMs : timing.length;
  const starts = timing.rule.between(
    floatingAt(from - length - 2 * dayMs, event.timezone),
    floatingAt(to + 2 * dayMs, event.timezone),
    true,
  );
  const byStart = new Map(
    exceptions.map((exception) => [exception.originalStart, exception]),
  );
  const seen = new Set<string>();
  const occurrences: CalendarEventOccurrence[] = [];
  for (const start of starts) {
    const occurrence = occurrenceAt(event, timing, start);
    seen.add(occurrence.originalStart);
    const exception = byStart.get(occurrence.originalStart);
    if (exception?.cancelled) continue;
    occurrences.push(
      exception?.override
        ? applyOverride(occurrence, exception.override)
        : occurrence,
    );
  }
  // An override can move an occurrence into the range from outside it.
  for (const exception of exceptions) {
    if (seen.has(exception.originalStart) || !exception.override) continue;
    const start = findStart(event, timing, exception.originalStart);
    if (start) {
      occurrences.push(
        applyOverride(occurrenceAt(event, timing, start), exception.override),
      );
    }
  }
  return occurrences;
}

/** Every occurrence overlapping `[from, to)`, by start then id. */
export function expandSeries(
  series: ICalendarEventSeries[],
  from: number,
  to: number,
): CalendarEventOccurrence[] {
  return series
    .flatMap((item) => expand(item, from, to))
    .map((occurrence) => ({ occurrence, bounds: bounds(occurrence) }))
    .filter(({ bounds: [start, end] }) => start < to && end > from)
    .sort(
      (a, b) =>
        a.bounds[0] - b.bounds[0] ||
        a.occurrence.id.localeCompare(b.occurrence.id),
    )
    .map(({ occurrence }) => occurrence);
}
