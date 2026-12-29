import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { startOfWeek } from "./calendarLayout";
import {
  formatDateRange,
  formatDay,
  formatTime,
  timeLabel,
} from "./calendarTime";
import { groupByDay, type IDayEntry } from "./groupByDay";
import { describeRecurrence } from "./recurrence";

interface IAgendaOptions {
  timeZone: string;
  /** First day shown, `YYYY-MM-DD`. */
  start: string;
  days: number;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
}

export interface IAgendaItem {
  key: string;
  occurrence: CalendarEventOccurrence;
  title: string;
  location: string | null;
  timeLabel: string;
  startTime: string | null;
  readOnly: boolean;
  dateSpan?: string;
  calendarName: string | null;
  color: string;
  recurrence: string | null;
}

export interface IAgendaDay {
  date: string;
  isToday: boolean;
  label: string;
  dateLabel: string;
  items: IAgendaItem[];
}

export function agendaHeading(
  date: Temporal.PlainDate,
  today: Temporal.PlainDate,
) {
  const isToday = date.equals(today);
  const weekday = date.toLocaleString(undefined, { weekday: "short" });
  return {
    date: date.toString(),
    isToday,
    label: isToday ? "Today" : weekday,
    dateLabel: isToday
      ? date.toLocaleString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        })
      : String(date.day),
  };
}

export function agendaWeek(
  selected: Temporal.PlainDate,
  byDay?: ReadonlyMap<string, IDayEntry[]>,
) {
  const first = startOfWeek(selected);
  return Array.from({ length: 7 }, (_, index) => {
    const date = first.add({ days: index });
    return {
      date: date.toString(),
      weekday: date.toLocaleString(undefined, { weekday: "narrow" }),
      dayNumber: date.day,
      label: formatDay(date),
      selected: date.equals(selected),
      hasEvents: byDay?.has(date.toString()),
    };
  });
}

export function agendaItem(
  { key, occurrence, calendar, span, day }: IDayEntry,
  time = timeLabel(span, day),
): IAgendaItem {
  return {
    key,
    occurrence,
    title: occurrence.title,
    location: occurrence.location,
    timeLabel: time,
    startTime: span.start ? formatTime(span.start) : null,
    readOnly: calendar.readOnly,
    calendarName: calendar.name,
    color: calendar.color,
    recurrence: occurrence.rrule ? describeRecurrence(occurrence.rrule) : null,
  };
}

/** List each occurrence once, on the first day visible in the agenda. */
export function useAgendaViewModel({
  timeZone,
  start,
  days,
  calendars,
  hiddenCalendarIds,
}: IAgendaOptions) {
  const occurrences = useResourceValue(calendarEvents);
  const store = useResourceStore(calendarEvents);
  const first = Temporal.PlainDate.from(start);
  const today = Temporal.Now.plainDateISO(timeZone);
  const byDay = groupByDay(occurrences, {
    timeZone,
    first: startOfWeek(first),
    last: first.add({ days: days - 1 }),
    calendars,
    hiddenCalendarIds,
  });

  const defaultId = calendars.find((calendar) => !calendar.readOnly)?.id;
  const agenda: IAgendaDay[] = [];
  for (let index = 0; index < days; index++) {
    const day = first.add({ days: index });
    const entries = byDay.get(day.toString()) ?? [];
    const items = entries
      .filter(({ span }) => index === 0 || day.equals(span.first))
      .map((entry) => {
        const { calendar, span } = entry;
        const multiDay = !span.first.equals(span.last);
        const time =
          multiDay && span.start && span.end
            ? `${formatTime(span.start)} – ${formatTime(span.end)}`
            : timeLabel(span, day);
        return {
          ...agendaItem(entry, time),
          dateSpan: multiDay
            ? formatDateRange(span.first, span.last)
            : undefined,
          calendarName: calendar.id === defaultId ? null : calendar.name,
        };
      });
    if (items.length) agenda.push({ ...agendaHeading(day, today), items });
  }

  return {
    days: agenda,
    week: agendaWeek(first, byDay),
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
  };
}
