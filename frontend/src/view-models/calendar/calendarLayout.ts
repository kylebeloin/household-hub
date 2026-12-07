import { Temporal } from "../../utils/time";
import { agendaDays, formatDay, formatShortDate } from "./calendarTime";

export const CalendarView = {
  Agenda: "agenda",
  Day: "day",
  Week: "week",
  Month: "month",
} as const;

export type CalendarView = (typeof CalendarView)[keyof typeof CalendarView];

/** Weeks start on Sunday (Temporal's `dayOfWeek` 7). */
export const weekStartsOn = 7;

/** A month grid always shows six weeks, so its height does not jump between months. */
export const monthGridDays = 42;

export function parseView(value: string | null): CalendarView {
  return (Object.values(CalendarView) as (string | null)[]).includes(value)
    ? (value as CalendarView)
    : CalendarView.Agenda;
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
  /** The month a month grid shows, `YYYY-MM`; `null` for the agenda. */
  month: string | null;
}

export function startOfWeek(date: Temporal.PlainDate): Temporal.PlainDate {
  return date.subtract({ days: (date.dayOfWeek - weekStartsOn + 7) % 7 });
}

export function layoutFor(
  view: CalendarView,
  anchor: Temporal.PlainDate,
  today: Temporal.PlainDate,
): ICalendarLayout {
  if (view === CalendarView.Month) {
    const first = anchor.with({ day: 1 });
    const containsToday =
      today.year === first.year && today.month === first.month;
    return {
      start: startOfWeek(first),
      days: monthGridDays,
      label: first.toLocaleString(undefined, {
        month: "long",
        year: "numeric",
      }),
      stepLabel: "month",
      previous: first.subtract({ months: 1 }),
      next: first.add({ months: 1 }),
      containsToday,
      newEventDate: containsToday ? today : first,
      month: first.toString().slice(0, 7),
    };
  }
  if (view === CalendarView.Week || view === CalendarView.Day) {
    const isWeek = view === CalendarView.Week;
    const start = isWeek ? startOfWeek(anchor) : anchor;
    const days = isWeek ? 7 : 1;
    const last = start.add({ days: days - 1 });
    const containsToday =
      Temporal.PlainDate.compare(start, today) <= 0 &&
      Temporal.PlainDate.compare(today, last) <= 0;
    return {
      start,
      days,
      label: isWeek
        ? `${formatShortDate(start)} – ${formatShortDate(last)}`
        : `${formatDay(start)}, ${start.year}`,
      stepLabel: isWeek ? "week" : "day",
      previous: start.subtract({ days }),
      next: start.add({ days }),
      containsToday,
      newEventDate: containsToday ? today : start,
      month: null,
    };
  }
  const last = anchor.add({ days: agendaDays - 1 });
  return {
    start: anchor,
    days: agendaDays,
    label: `${formatShortDate(anchor)} – ${formatShortDate(last)}`,
    stepLabel: "two weeks",
    previous: anchor.subtract({ days: agendaDays }),
    next: anchor.add({ days: agendaDays }),
    containsToday: anchor.equals(today),
    newEventDate: anchor,
    month: null,
  };
}
