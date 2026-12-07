import { useCalendarEvents } from "../../contexts/calendar";
import type { ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { groupByDay, type IDayEntry } from "./groupByDay";
import { agendaItem, type IAgendaItem } from "./useAgendaViewModel";

export const KioskEventState = {
  Over: "over",
  Now: "now",
  Later: "later",
} as const;
export type KioskEventState =
  (typeof KioskEventState)[keyof typeof KioskEventState];

export interface IKioskItem extends IAgendaItem {
  state: KioskEventState;
}

export interface IKioskDay {
  date: string;
  label: string;
  items: IAgendaItem[];
}

interface IKioskAgendaOptions {
  timeZone: string;
  now: Temporal.ZonedDateTime;
  /** Days shown, today included. */
  days: number;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
}

function stateOf({ span }: IDayEntry, now: Temporal.ZonedDateTime) {
  if (!span.start || !span.end) return KioskEventState.Later;
  if (Temporal.ZonedDateTime.compare(span.end, now) <= 0)
    return KioskEventState.Over;
  if (Temporal.ZonedDateTime.compare(span.start, now) <= 0)
    return KioskEventState.Now;
  return KioskEventState.Later;
}

/** Today's occurrences with whether each is over or happening, then every following day, empty or not. */
export function useKioskAgendaViewModel({
  timeZone,
  now,
  days,
  calendars,
  hiddenCalendarIds,
}: IKioskAgendaOptions) {
  const occurrences = useCalendarEvents();
  const today = now.toPlainDate();
  const byDay = groupByDay(occurrences, {
    timeZone,
    first: today,
    last: today.add({ days: days - 1 }),
    calendars,
    hiddenCalendarIds,
  });
  const entriesOn = (day: Temporal.PlainDate) =>
    byDay.get(day.toString()) ?? [];

  return {
    date: today.toString(),
    today: entriesOn(today).map((entry): IKioskItem => ({
      ...agendaItem(entry),
      state: stateOf(entry, now),
    })),
    upcoming: Array.from({ length: days - 1 }, (_, index): IKioskDay => {
      const day = today.add({ days: index + 1 });
      return {
        date: day.toString(),
        label:
          index === 0
            ? "Tomorrow"
            : day.toLocaleString(undefined, {
                weekday: "long",
                month: "short",
                day: "numeric",
              }),
        items: entriesOn(day).map(agendaItem),
      };
    }),
  };
}
