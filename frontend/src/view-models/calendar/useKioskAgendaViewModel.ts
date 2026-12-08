import { calendarEvents } from "../../contexts/calendar";
import { useResourceValue } from "../../contexts/household";
import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../models";
import { Temporal } from "../../utils/time";
import { formatTime } from "./calendarTime";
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
  /** When it starts on this day, for one-line rows: "9:00 AM", "All day" or "Until 12:30 AM". */
  start: string;
  attendees: IHouseholdMember[];
  /** Every attendee by name, for assistive tech; empty when there are none. */
  attendeeNames: string;
}

export interface IKioskDay {
  date: string;
  label: string;
  items: IKioskItem[];
}

interface IKioskAgendaOptions {
  timeZone: string;
  now: Temporal.ZonedDateTime;
  /** Days shown, today included. */
  days: number;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  members: IHouseholdMember[];
  /** Only events this member attends, plus those with no attendees; `null` for everyone. */
  personId: string | null;
}

function stateOf({ span }: IDayEntry, now: Temporal.ZonedDateTime) {
  if (!span.start || !span.end) return KioskEventState.Later;
  if (Temporal.ZonedDateTime.compare(span.end, now) <= 0)
    return KioskEventState.Over;
  if (Temporal.ZonedDateTime.compare(span.start, now) <= 0)
    return KioskEventState.Now;
  return KioskEventState.Later;
}

function startOf({ span, day }: IDayEntry): string {
  if (!span.start || !span.end) return "All day";
  if (day.equals(span.first)) return formatTime(span.start);
  if (day.equals(span.last)) return `Until ${formatTime(span.end)}`;
  return "All day";
}

/** How long until `start`, such as "in 25 min" or "in 2 h 5 min". */
function untilLabel(
  start: Temporal.ZonedDateTime,
  now: Temporal.ZonedDateTime,
): string {
  const minutes = Math.ceil(
    (start.epochMilliseconds - now.epochMilliseconds) / 60_000,
  );
  if (minutes <= 1) return "Starting now";
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
}

/**
 * Today split around the present moment (all-day, what is on now or next,
 * the rest of today and what is over), then each following day.
 */
export function useKioskAgendaViewModel({
  timeZone,
  now,
  days,
  calendars,
  hiddenCalendarIds,
  members,
  personId,
}: IKioskAgendaOptions) {
  const occurrences = useResourceValue(calendarEvents);
  const today = now.toPlainDate();
  const forPerson = (occurrence: CalendarEventOccurrence) =>
    !personId ||
    occurrence.attendeeUserIds.length === 0 ||
    occurrence.attendeeUserIds.includes(personId);
  const byDay = groupByDay(occurrences.filter(forPerson), {
    timeZone,
    first: today,
    last: today.add({ days: days - 1 }),
    calendars,
    hiddenCalendarIds,
  });
  const names = new Map(members.map((member) => [member.id, member]));
  const itemOf = (entry: IDayEntry): IKioskItem => {
    const ids = entry.occurrence.attendeeUserIds;
    return {
      ...agendaItem(entry),
      state: stateOf(entry, now),
      start: startOf(entry),
      attendees: members.filter((member) => ids.includes(member.id)),
      attendeeNames: ids
        .map((id) => names.get(id)?.displayName ?? "Former member")
        .join(", "),
    };
  };
  const itemsOn = (day: Temporal.PlainDate) =>
    (byDay.get(day.toString()) ?? []).map(itemOf);

  const todays = byDay.get(today.toString()) ?? [];
  const timed = todays.filter((entry) => startOf(entry) !== "All day");
  const stateIs = (state: KioskEventState) => (entry: IDayEntry) =>
    stateOf(entry, now) === state;
  const current = timed.filter(stateIs(KioskEventState.Now));
  const later = timed.filter(stateIs(KioskEventState.Later));
  // Several events starting together are all "next".
  const nextStart = later[0]?.span.start;
  const focus = current.length
    ? current
    : later.filter((entry) => nextStart && entry.span.start?.equals(nextStart));

  return {
    date: today.toString(),
    allDay: todays.filter((entry) => startOf(entry) === "All day").map(itemOf),
    /** What is on now or, failing that, what starts next. */
    focus: focus.map((entry) => ({
      ...itemOf(entry),
      relative:
        current.length || !entry.span.start
          ? "Now"
          : untilLabel(entry.span.start, now),
    })),
    later: later.filter((entry) => !focus.includes(entry)).map(itemOf),
    earlier: timed.filter(stateIs(KioskEventState.Over)).map(itemOf),
    upcoming: Array.from({ length: days - 1 }, (_, index): IKioskDay => {
      const day = today.add({ days: index + 1 });
      return {
        date: day.toString(),
        label:
          index === 0
            ? "Tomorrow"
            : day.toLocaleString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              }),
        items: itemsOn(day),
      };
    }),
  };
}
