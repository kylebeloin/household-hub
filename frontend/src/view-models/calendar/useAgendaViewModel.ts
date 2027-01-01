import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { formatDateRange, formatTime, timeLabel } from "./calendarTime";
import { groupByDay, type IDayEntry } from "./groupByDay";
import { describeRecurrence } from "./recurrence";

interface IAgendaOptions {
  timeZone: string;
  /** First day shown, `YYYY-MM-DD`. */
  start: string;
  days: number;
  /** The selected day, `YYYY-MM-DD`. */
  focus: string;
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
  label: string;
  dateLabel: string;
  items: IAgendaItem[];
}

export function agendaHeading(
  date: Temporal.PlainDate,
  today: Temporal.PlainDate,
) {
  const weekday = date.toLocaleString(undefined, { weekday: "long" });
  return {
    date: date.toString(),
    label: date.equals(today) ? `Today, ${weekday}` : weekday,
    dateLabel: String(date.day),
  };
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

export function agendaItems(
  entries: IDayEntry[],
  defaultId: string | undefined,
) {
  return entries.map((entry) => {
    const { calendar, span, day } = entry;
    const multiDay = !span.first.equals(span.last);
    const time =
      multiDay && span.start && span.end
        ? `${formatTime(span.start)} – ${formatTime(span.end)}`
        : timeLabel(span, day);
    return {
      ...agendaItem(entry, time),
      dateSpan: multiDay ? formatDateRange(span.first, span.last) : undefined,
      calendarName: calendar.id === defaultId ? null : calendar.name,
    };
  });
}

/**
 * List each occurrence once, on the first day visible in the list. The focus day
 * is listed even when empty, so it stays on screen and can move between views.
 */
export function useAgendaViewModel({
  timeZone,
  start,
  days,
  focus,
  calendars,
  hiddenCalendarIds,
}: IAgendaOptions) {
  const occurrences = useResourceValue(calendarEvents);
  const store = useResourceStore(calendarEvents);
  const first = Temporal.PlainDate.from(start);
  const today = Temporal.Now.plainDateISO(timeZone);
  const byDay = groupByDay(occurrences, {
    timeZone,
    first,
    last: first.add({ days: days - 1 }),
    calendars,
    hiddenCalendarIds,
  });

  const defaultId = calendars.find((calendar) => !calendar.readOnly)?.id;
  const agenda: IAgendaDay[] = [];
  for (let index = 0; index < days; index++) {
    const day = first.add({ days: index });
    const entries = byDay.get(day.toString()) ?? [];
    const items = agendaItems(
      entries.filter(({ span }) => index === 0 || day.equals(span.first)),
      defaultId,
    );
    if (items.length || day.toString() === focus)
      agenda.push({ ...agendaHeading(day, today), items });
  }

  return {
    days: agenda,
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
  };
}
