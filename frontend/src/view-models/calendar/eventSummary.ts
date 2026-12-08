import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../models";
import { Temporal } from "../../utils/time";
import { formatDay, formatTime, spanOf } from "./calendarTime";
import { describeRecurrence } from "./recurrence";

interface IEventSummaryOptions {
  occurrence: CalendarEventOccurrence;
  timeZone: string;
  calendars: ICalendar[];
  members: IHouseholdMember[];
}

/** An occurrence's details, worded for reading at a glance. */
export function eventSummary({
  occurrence,
  timeZone,
  calendars,
  members,
}: IEventSummaryOptions) {
  const span = spanOf(occurrence, timeZone);
  const calendar = calendars.find((item) => item.id === occurrence.calendarId);
  const sameDay = span.first.equals(span.last);
  let when: string;
  if (span.start && span.end) {
    when = sameDay
      ? `${formatDay(span.first)}, ${formatTime(span.start)} – ${formatTime(span.end)}`
      : `${formatDay(span.first)}, ${formatTime(span.start)} – ${formatDay(span.last)}, ${formatTime(span.end)}`;
  } else {
    when = sameDay
      ? `${formatDay(span.first)}, all day`
      : `${formatDay(span.first)} – ${formatDay(span.last)}`;
  }
  const names = new Map(
    members.map((member) => [member.id, member.displayName]),
  );
  const today = Temporal.Now.plainDateISO(timeZone);
  return {
    title: occurrence.title,
    when,
    isPast: Temporal.PlainDate.compare(span.last, today) < 0,
    calendarName: calendar?.name ?? "Unknown calendar",
    color: calendar?.color ?? "currentColor",
    readOnly: !!calendar?.readOnly,
    recurrence: occurrence.rrule ? describeRecurrence(occurrence.rrule) : null,
    location: occurrence.location,
    attendees: members.filter((member) =>
      occurrence.attendeeUserIds.includes(member.id),
    ),
    /** Every attendee by name, including former members. */
    attendeeNames: occurrence.attendeeUserIds
      .map((id) => names.get(id) ?? "Former member")
      .join(", "),
    zoneNote:
      occurrence.timezone === timeZone
        ? null
        : `Planned in ${occurrence.timezone}`,
  };
}
