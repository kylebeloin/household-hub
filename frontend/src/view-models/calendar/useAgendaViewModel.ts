import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { formatDay, timeLabel } from "./calendarTime";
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
  calendarName: string;
  color: string;
  recurrence: string | null;
}

export interface IAgendaDay {
  date: string;
  label: string;
  isToday: boolean;
  items: IAgendaItem[];
}

export function agendaItem({
  key,
  occurrence,
  calendar,
  span,
  day,
}: IDayEntry): IAgendaItem {
  return {
    key,
    occurrence,
    title: occurrence.title,
    location: occurrence.location,
    timeLabel: timeLabel(span, day),
    calendarName: calendar.name,
    color: calendar.color,
    recurrence: occurrence.rrule ? describeRecurrence(occurrence.rrule) : null,
  };
}

/** Visible occurrences grouped under each day they cover, in the viewer's zone. */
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
    first,
    last: first.add({ days: days - 1 }),
    calendars,
    hiddenCalendarIds,
  });

  const agenda: IAgendaDay[] = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entries]) => {
      const plain = Temporal.PlainDate.from(date);
      return {
        date,
        label: formatDay(plain),
        isToday: plain.equals(today),
        items: entries.map(agendaItem),
      };
    });

  return {
    days: agenda,
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
  };
}
