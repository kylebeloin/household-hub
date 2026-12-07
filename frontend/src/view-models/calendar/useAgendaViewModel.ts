import {
  useCalendarEvents,
  useCalendarEventsStore,
} from "../../contexts/calendar";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { formatDay, spanOf, timeLabel } from "./calendarTime";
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

/** Visible occurrences grouped under each day they cover, in the viewer's zone. */
export function useAgendaViewModel({
  timeZone,
  start,
  days,
  calendars,
  hiddenCalendarIds,
}: IAgendaOptions) {
  const occurrences = useCalendarEvents();
  const store = useCalendarEventsStore();
  const first = Temporal.PlainDate.from(start);
  const last = first.add({ days: days - 1 });
  const today = Temporal.Now.plainDateISO(timeZone);
  const byId = new Map(calendars.map((calendar) => [calendar.id, calendar]));
  const hidden = new Set(hiddenCalendarIds);
  const buckets = new Map<string, { sortKey: number; item: IAgendaItem }[]>();

  for (const occurrence of occurrences) {
    const calendar = byId.get(occurrence.calendarId);
    if (!calendar || hidden.has(calendar.id)) continue;
    const span = spanOf(occurrence, timeZone);
    let day =
      Temporal.PlainDate.compare(span.first, first) < 0 ? first : span.first;
    while (
      Temporal.PlainDate.compare(day, span.last) <= 0 &&
      Temporal.PlainDate.compare(day, last) <= 0
    ) {
      const key = day.toString();
      const bucket = buckets.get(key) ?? [];
      bucket.push({
        // All-day and continuing entries sort before anything starting that day.
        sortKey:
          span.start && day.equals(span.first)
            ? span.start.epochMilliseconds
            : Number.MIN_SAFE_INTEGER,
        item: {
          key: `${occurrence.id}/${occurrence.originalStart}/${key}`,
          occurrence,
          title: occurrence.title,
          location: occurrence.location,
          timeLabel: timeLabel(span, day),
          calendarName: calendar.name,
          color: calendar.color,
          recurrence: occurrence.rrule
            ? describeRecurrence(occurrence.rrule)
            : null,
        },
      });
      buckets.set(key, bucket);
      day = day.add({ days: 1 });
    }
  }

  const agenda: IAgendaDay[] = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entries]) => {
      const plain = Temporal.PlainDate.from(date);
      return {
        date,
        label: formatDay(plain),
        isToday: plain.equals(today),
        items: entries
          .sort((a, b) => a.sortKey - b.sortKey)
          .map((entry) => entry.item),
      };
    });

  return {
    days: agenda,
    isRefreshing: store.isRefreshing,
    refresh: store.refresh,
  };
}
