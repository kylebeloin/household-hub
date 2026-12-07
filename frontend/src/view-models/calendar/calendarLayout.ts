import { Temporal } from "../../utils/time";
import { agendaDays, formatShortDate } from "./calendarTime";

export const CalendarView = {
  Agenda: "agenda",
  Month: "month",
} as const;

export type CalendarView = (typeof CalendarView)[keyof typeof CalendarView];

/** Weeks start on Sunday (Temporal's `dayOfWeek` 7). */
export const weekStartsOn = 7;

/** A month grid always shows six weeks, so its height does not jump between months. */
export const monthGridDays = 42;

export function parseView(value: string | null): CalendarView {
  return value === CalendarView.Month
    ? CalendarView.Month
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
