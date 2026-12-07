import { useEffect, useState } from "react";
import {
  useCalendarEvents,
  useCalendarEventsStore,
} from "../../contexts/calendar";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { formatDay, formatTime, timeLabel } from "./calendarTime";
import { groupByDay, type IDayEntry } from "./groupByDay";
import { placeSlots } from "./placeSlots";

const minutesPerDay = 24 * 60;
/** A short event still gets a block tall enough to read. */
const minimumMinutes = 20;

interface ITimeGridOptions {
  timeZone: string;
  /** First day shown, `YYYY-MM-DD`. */
  start: string;
  days: number;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
}

export interface ITimeGridChip {
  key: string;
  occurrence: CalendarEventOccurrence;
  title: string;
  color: string;
  label: string;
}

export interface ITimeGridBlock extends ITimeGridChip {
  time: string;
  /** Position within the day column, as percentages. */
  top: number;
  height: number;
  left: number;
  width: number;
}

export interface ITimeGridDay {
  date: string;
  label: string;
  weekday: string;
  dayNumber: number;
  isToday: boolean;
  /** All-day events, and timed ones that run past midnight. */
  allDay: ITimeGridChip[];
  blocks: ITimeGridBlock[];
}

function minutesInto(time: Temporal.ZonedDateTime): number {
  return time.hour * 60 + time.minute;
}

function chipOf(entry: IDayEntry, day: Temporal.PlainDate): ITimeGridChip {
  return {
    key: entry.key,
    occurrence: entry.occurrence,
    title: entry.occurrence.title,
    color: entry.calendar.color,
    label: `${entry.occurrence.title}, ${timeLabel(entry.span, day)}, ${entry.calendar.name}`,
  };
}

/** Days of a week or day view: an all-day row and timed blocks laid out side by side where they overlap. */
export function useTimeGridViewModel({
  timeZone,
  start,
  days,
  calendars,
  hiddenCalendarIds,
}: ITimeGridOptions) {
  const occurrences = useCalendarEvents();
  const store = useCalendarEventsStore();
  const first = Temporal.PlainDate.from(start);
  const byDay = groupByDay(occurrences, {
    timeZone,
    first,
    last: first.add({ days: days - 1 }),
    calendars,
    hiddenCalendarIds,
  });
  const [now, setNow] = useState(() => Temporal.Now.zonedDateTimeISO(timeZone));

  useEffect(() => {
    const timer = setInterval(
      () => setNow(Temporal.Now.zonedDateTimeISO(timeZone)),
      60_000,
    );
    return () => clearInterval(timer);
  }, [timeZone]);

  const today = now.toPlainDate();
  const gridDays: ITimeGridDay[] = Array.from({ length: days }, (_, i) => {
    const day = first.add({ days: i });
    const entries = byDay.get(day.toString()) ?? [];
    const timed = entries.flatMap((entry) => {
      const { start: begins, end: ends, first: from, last: to } = entry.span;
      return begins && ends && from.equals(to) ? [{ entry, begins, ends }] : [];
    });
    const timedEntries = new Set(timed.map(({ entry }) => entry));
    const slots = timed.map(({ begins, ends }) => {
      const begin = minutesInto(begins);
      const finish = ends.toPlainDate().equals(day)
        ? minutesInto(ends)
        : minutesPerDay;
      return {
        start: begin,
        end: Math.min(minutesPerDay, Math.max(finish, begin + minimumMinutes)),
      };
    });
    const placements = placeSlots(slots);
    return {
      date: day.toString(),
      label: formatDay(day),
      weekday: day.toLocaleString(undefined, { weekday: "short" }),
      dayNumber: day.day,
      isToday: day.equals(today),
      allDay: entries
        .filter((entry) => !timedEntries.has(entry))
        .map((entry) => chipOf(entry, day)),
      blocks: timed.map(({ entry, begins, ends }, index) => {
        const { column, columns } = placements[index];
        return {
          ...chipOf(entry, day),
          time: `${formatTime(begins)} – ${formatTime(ends)}`,
          top: (slots[index].start / minutesPerDay) * 100,
          height:
            ((slots[index].end - slots[index].start) / minutesPerDay) * 100,
          left: (column / columns) * 100,
          width: 100 / columns,
        };
      }),
    };
  });

  const midnight = Temporal.PlainTime.from("00:00");
  return {
    days: gridDays,
    hasAllDay: gridDays.some((day) => day.allDay.length),
    hours: Array.from({ length: 24 }, (_, hour) =>
      midnight.add({ hours: hour }).toLocaleString(undefined, {
        hour: "numeric",
      }),
    ),
    /** Where the current-time line sits in today's column, as a percentage; `null` when today is not shown. */
    nowTop: gridDays.some((day) => day.isToday)
      ? (minutesInto(now) / minutesPerDay) * 100
      : null,
    isRefreshing: store.isRefreshing,
  };
}
