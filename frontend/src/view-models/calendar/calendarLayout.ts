import { Temporal } from "../../utils/time";
import { formatDateRange, formatDay, needsYear } from "./calendarTime";

export const CalendarView = {
  Day: "day",
  Week: "week",
  Month: "month",
} as const;

export type CalendarView = (typeof CalendarView)[keyof typeof CalendarView];

/** Whether a view lays its range out as a timeline or month grid, or lists its events. */
export const CalendarDisplay = {
  Grid: "grid",
  List: "list",
} as const;

export type CalendarDisplay =
  (typeof CalendarDisplay)[keyof typeof CalendarDisplay];

/** `?list` and `view=agenda` links predate `display`; both open the list. */
export function parseDisplay(params: URLSearchParams): CalendarDisplay {
  return params.get("display") === CalendarDisplay.List ||
    params.has("list") ||
    params.get("view") === "agenda"
    ? CalendarDisplay.List
    : CalendarDisplay.Grid;
}

/** Weeks start on Sunday (Temporal's `dayOfWeek` 7). */
export const weekStartsOn = 7;

/** Phones show this many days in the week view, starting on the chosen day; seven columns are too narrow to read. */
export const compactWeekDays = 3;

export function parseView(value: string | null): CalendarView {
  return (Object.values(CalendarView) as (string | null)[]).includes(value)
    ? (value as CalendarView)
    : CalendarView.Day;
}

/** The days a view shows around `anchor`, and where its previous and next buttons go. */
export interface ICalendarLayout {
  /** First day shown. */
  start: Temporal.PlainDate;
  days: number;
  label: string;
  /** Names one step for the previous and next buttons, such as "month". */
  stepLabel: string;
  previous: Temporal.PlainDate;
  next: Temporal.PlainDate;
  containsToday: boolean;
  /** The day a new event starts on. */
  newEventDate: Temporal.PlainDate;
  /** The month a month grid shows, `YYYY-MM`; `null` for the timelines and lists. */
  month: string | null;
}

export function startOfWeek(date: Temporal.PlainDate): Temporal.PlainDate {
  return date.subtract({ days: (date.dayOfWeek - weekStartsOn + 7) % 7 });
}

export function layoutFor(
  view: CalendarView,
  anchor: Temporal.PlainDate,
  today: Temporal.PlainDate,
  compact = false,
  list = false,
): ICalendarLayout {
  if (view === CalendarView.Month) {
    const first = anchor.with({ day: 1 });
    const start = list ? first : startOfWeek(first);
    const daysInGrid = first.since(start).days + first.daysInMonth;
    const containsToday =
      today.year === first.year && today.month === first.month;
    return {
      start,
      // Keep the desktop grid stable; leave room for the phone's agenda.
      days: list
        ? first.daysInMonth
        : compact
          ? Math.ceil(daysInGrid / 7) * 7
          : 42,
      label: first.toLocaleString(undefined, {
        month: "long",
        year: needsYear(first) ? "numeric" : undefined,
      }),
      stepLabel: "month",
      previous: first.subtract({ months: 1 }),
      next: first.add({ months: 1 }),
      containsToday,
      newEventDate: compact ? anchor : containsToday ? today : first,
      month: list ? null : first.toString().slice(0, 7),
    };
  }
  const isWeek = view === CalendarView.Week;
  const days = !isWeek ? 1 : compact ? compactWeekDays : 7;
  const start = isWeek && !compact ? startOfWeek(anchor) : anchor;
  const last = start.add({ days: days - 1 });
  const containsToday =
    Temporal.PlainDate.compare(start, today) <= 0 &&
    Temporal.PlainDate.compare(today, last) <= 0;
  return {
    start,
    days,
    label: isWeek
      ? formatDateRange(start, last)
      : compact
        ? start.toLocaleString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: needsYear(start) ? "numeric" : undefined,
          })
        : needsYear(start)
          ? `${formatDay(start)}, ${start.year}`
          : formatDay(start),
    stepLabel: !isWeek ? "day" : compact ? `${days} days` : "week",
    previous: start.subtract({ days }),
    next: start.add({ days }),
    containsToday,
    newEventDate: containsToday ? today : start,
    month: null,
  };
}
