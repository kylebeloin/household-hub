import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal, useNow } from "../../utils/time";
import { startOfWeek } from "./calendarLayout";
import {
  formatDateRange,
  formatDay,
  formatTime,
  formatWeekdayInitial,
  timeLabel,
} from "./calendarTime";
import { dateDots, groupByDay, type IDayEntry } from "./groupByDay";
import { placeSlots } from "./placeSlots";
import { agendaWeek } from "./useAgendaViewModel";

const minutesPerDay = 24 * 60;
// A 28px touch target occupies 48 minutes in a 35px hour.
const minimumMinutes = 48;

// Format wall-clock hours independently of the device's time zone and DST.
const hourFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  timeZone: "UTC",
});
const hours = Array.from({ length: 24 }, (_, hour) => {
  const instant = hour * 60 * 60 * 1000;
  const full = hourFormatter.format(instant);
  const number = hourFormatter
    .formatToParts(instant)
    .find((part) => part.type === "hour")?.value;
  return { full, short: hour === 12 ? full : (number ?? full) };
});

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
  readOnly: boolean;
  showSource: boolean;
}

export interface ITimeGridBlock extends ITimeGridChip {
  startTime: string;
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
  dots: ReturnType<typeof dateDots>;
  blocks: ITimeGridBlock[];
}

function minutesInto(time: Temporal.ZonedDateTime): number {
  return time.hour * 60 + time.minute;
}

function chipOf(
  entry: IDayEntry,
  defaultId: string | undefined,
): ITimeGridChip {
  return {
    key: entry.key,
    occurrence: entry.occurrence,
    title: entry.occurrence.title,
    color: entry.calendar.color,
    label: `${entry.occurrence.title}, ${timeLabel(entry.span, entry.day)}, ${entry.calendar.name}`,
    readOnly: entry.calendar.readOnly,
    showSource: entry.calendar.id !== defaultId,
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
  const occurrences = useResourceValue(calendarEvents);
  const store = useResourceStore(calendarEvents);
  const first = Temporal.PlainDate.from(start);
  const weekStart = days === 1 ? startOfWeek(first) : null;
  const byDay = groupByDay(occurrences, {
    timeZone,
    first: weekStart ?? first,
    last: weekStart
      ? weekStart.add({ days: 6 })
      : first.add({ days: days - 1 }),
    calendars,
    hiddenCalendarIds,
  });
  const now = useNow(timeZone);

  const today = now.toPlainDate();
  const defaultId = calendars.find((calendar) => !calendar.readOnly)?.id;
  const bands: (ITimeGridChip & { column: number; span: number })[] = [];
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
    const allDay = entries.filter((entry) => !timedEntries.has(entry));
    for (const entry of allDay) {
      const { first: begins, last: ends } = entry.span;
      if (i > 0 && !day.equals(begins)) continue;
      const chip = chipOf(entry, defaultId);
      const dates = begins.equals(ends)
        ? formatDay(day)
        : formatDateRange(begins, ends);
      bands.push({
        ...chip,
        label: `${chip.label}, ${dates}`,
        column: i + 1,
        span: Math.min(days - i, ends.since(day).days + 1),
      });
    }
    return {
      date: day.toString(),
      label: formatDay(day),
      weekday: formatWeekdayInitial(day),
      dayNumber: day.day,
      isToday: day.equals(today),
      dots: dateDots(entries),
      blocks: timed.map(({ entry, begins }, index) => {
        const { column, columns } = placements[index];
        return {
          ...chipOf(entry, defaultId),
          startTime: formatTime(begins),
          top: (slots[index].start / minutesPerDay) * 100,
          height:
            ((slots[index].end - slots[index].start) / minutesPerDay) * 100,
          left: (column / columns) * 100,
          width: 100 / columns,
        };
      }),
    };
  });

  return {
    days: gridDays,
    week: weekStart ? agendaWeek(first, today, byDay) : null,
    bands,
    hasAllDay: bands.length > 0,
    hours,
    /** Where the current-time line sits, as a percentage; `null` when today is not shown. */
    nowTop: gridDays.some((day) => day.isToday)
      ? (minutesInto(now) / minutesPerDay) * 100
      : null,
    isRefreshing: store.isRefreshing,
  };
}
