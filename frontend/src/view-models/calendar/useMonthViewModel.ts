import { useState } from "react";
import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { formatDay, formatTime, timeLabel } from "./calendarTime";
import { monthGridDays, startOfWeek } from "./calendarLayout";
import { groupByDay } from "./groupByDay";

/** Chips a cell shows before "+N more". */
export const monthCellLimit = 3;

interface IMonthOptions {
  timeZone: string;
  /** First day of the grid, `YYYY-MM-DD`. */
  start: string;
  /** The month shown, `YYYY-MM`; days outside it are dimmed. */
  month: string;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
}

export interface IMonthChip {
  key: string;
  occurrence: CalendarEventOccurrence;
  title: string;
  /** Start time when it starts on this day at a time; empty for all-day and continuing entries. */
  time: string;
  color: string;
  /** Read by screen readers: title, time and calendar. */
  label: string;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

export interface IMonthDay {
  date: string;
  dayNumber: number;
  label: string;
  isToday: boolean;
  inMonth: boolean;
  chips: IMonthChip[];
  moreCount: number;
}

const arrowSteps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/** A six-week grid of the month's occurrences, with one keyboard-active cell. */
export function useMonthViewModel({
  timeZone,
  start,
  month,
  calendars,
  hiddenCalendarIds,
}: IMonthOptions) {
  const occurrences = useResourceValue(calendarEvents);
  const store = useResourceStore(calendarEvents);
  const first = Temporal.PlainDate.from(start);
  const last = first.add({ days: monthGridDays - 1 });
  const today = Temporal.Now.plainDateISO(timeZone);
  const byDay = groupByDay(occurrences, {
    timeZone,
    first,
    last,
    calendars,
    hiddenCalendarIds,
  });
  const defaultActive = today.toString().startsWith(month)
    ? today.toString()
    : `${month}-01`;
  const [activeDate, setActiveDate] = useState(defaultActive);
  // A grid change (another month, or a reload) can leave the chosen day outside it.
  const active =
    activeDate >= first.toString() && activeDate <= last.toString()
      ? activeDate
      : defaultActive;

  const days: IMonthDay[] = Array.from({ length: monthGridDays }, (_, i) => {
    const day = first.add({ days: i });
    const date = day.toString();
    const entries = byDay.get(date) ?? [];
    return {
      date,
      dayNumber: day.day,
      label: formatDay(day),
      isToday: day.equals(today),
      inMonth: date.startsWith(month),
      moreCount: Math.max(0, entries.length - monthCellLimit),
      chips: entries.slice(0, monthCellLimit).map((entry) => {
        const time =
          entry.startsAtTime && entry.span.start
            ? formatTime(entry.span.start)
            : "";
        return {
          key: entry.key,
          occurrence: entry.occurrence,
          title: entry.occurrence.title,
          time,
          color: entry.calendar.color,
          label: `${entry.occurrence.title}, ${timeLabel(entry.span, day)}, ${entry.calendar.name}`,
          continuesBefore:
            Temporal.PlainDate.compare(entry.span.first, day) < 0,
          continuesAfter: Temporal.PlainDate.compare(entry.span.last, day) > 0,
        };
      }),
    };
  });

  const weekStart = startOfWeek(today);
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const day = weekStart.add({ days: i });
    return {
      short: day.toLocaleString(undefined, { weekday: "short" }),
      long: day.toLocaleString(undefined, { weekday: "long" }),
    };
  });

  /** The cell a key moves to from the active one, clamped to the grid; `null` when the key does not move. */
  function cellAfterKey(key: string): string | null {
    const offset = Temporal.PlainDate.from(active).since(first).days;
    let target: number;
    if (key in arrowSteps) target = offset + arrowSteps[key];
    else if (key === "Home") target = offset - (offset % 7);
    else if (key === "End") target = offset - (offset % 7) + 6;
    else return null;
    const clamped = Math.min(monthGridDays - 1, Math.max(0, target));
    return first.add({ days: clamped }).toString();
  }

  return {
    weeks: Array.from({ length: monthGridDays / 7 }, (_, week) =>
      days.slice(week * 7, week * 7 + 7),
    ),
    weekdays,
    activeDate: active,
    setActiveDate,
    cellAfterKey,
    isRefreshing: store.isRefreshing,
  };
}
