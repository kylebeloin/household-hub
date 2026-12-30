import { useState } from "react";
import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import {
  formatDay,
  formatTime,
  formatWeekdayInitial,
  timeLabel,
} from "./calendarTime";
import { startOfWeek } from "./calendarLayout";
import { datePreviewLimit, groupByDay } from "./groupByDay";
import { agendaItems } from "./useAgendaViewModel";

interface IMonthOptions {
  timeZone: string;
  /** First day of the grid, `YYYY-MM-DD`. */
  start: string;
  days: number;
  /** Compact Month shows this day's agenda; the desktop grid has no selection. */
  selectedDate: string | null;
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

/** Keyboard focus moves independently of the date selected for the agenda. */
export function useMonthViewModel({
  timeZone,
  start,
  days: dayCount,
  selectedDate,
  month,
  calendars,
  hiddenCalendarIds,
}: IMonthOptions) {
  const occurrences = useResourceValue(calendarEvents);
  const store = useResourceStore(calendarEvents);
  const first = Temporal.PlainDate.from(start);
  const last = first.add({ days: dayCount - 1 });
  const today = Temporal.Now.plainDateISO(timeZone);
  const byDay = groupByDay(occurrences, {
    timeZone,
    first,
    last,
    calendars,
    hiddenCalendarIds,
  });
  const selected = selectedDate ? Temporal.PlainDate.from(selectedDate) : null;
  const agenda = selected && {
    date: selected.toString(),
    label: selected.toLocaleString(undefined, { weekday: "long" }),
    dateLabel: String(selected.day),
    items: agendaItems(
      byDay.get(selected.toString()) ?? [],
      calendars.find((calendar) => !calendar.readOnly)?.id,
    ),
  };
  const defaultActive =
    selectedDate ??
    (today.toString().startsWith(month) ? today.toString() : `${month}-01`);
  const [activeDate, setActiveDate] = useState<string | null>(null);
  // A grid change (another month, or a reload) can leave the chosen day outside it.
  const active =
    activeDate &&
    activeDate >= first.toString() &&
    activeDate <= last.toString()
      ? activeDate
      : defaultActive;

  const days: IMonthDay[] = Array.from({ length: dayCount }, (_, i) => {
    const day = first.add({ days: i });
    const date = day.toString();
    const entries = byDay.get(date) ?? [];
    return {
      date,
      dayNumber: day.day,
      label: formatDay(day),
      isToday: day.equals(today),
      inMonth: date.startsWith(month),
      moreCount: Math.max(0, entries.length - datePreviewLimit),
      chips: entries.slice(0, datePreviewLimit).map((entry) => {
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
      narrow: formatWeekdayInitial(day),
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
    const clamped = Math.min(dayCount - 1, Math.max(0, target));
    return first.add({ days: clamped }).toString();
  }

  return {
    agenda,
    weeks: Array.from({ length: dayCount / 7 }, (_, week) =>
      days.slice(week * 7, week * 7 + 7),
    ),
    weekdays,
    activeDate: active,
    setActiveDate,
    cellAfterKey,
    isRefreshing: store.isRefreshing,
  };
}
