import type { ITodoItem } from "../../models";
import { Temporal } from "../../utils/time";
import { formatShortDate, formatTime } from "../calendar/calendarTime";

/** A deadline as the date and time fields hold it; both empty when there is none. */
export interface IDeadlineDraft {
  date: string;
  time: string;
}

export const noDeadline: IDeadlineDraft = { date: "", time: "" };

export function deadlineDraft(
  dueAt: string | null,
  timeZone: string,
): IDeadlineDraft {
  if (!dueAt) return noDeadline;
  const local = Temporal.Instant.from(dueAt)
    .toZonedDateTimeISO(timeZone)
    .toPlainDateTime();
  return {
    date: local.toPlainDate().toString(),
    time: local.toPlainTime().toString({ smallestUnit: "minute" }),
  };
}

/** Why the draft cannot be saved, or `null`. */
export function deadlineError({ date, time }: IDeadlineDraft): string | null {
  return !date === !time
    ? null
    : "Enter both a due date and a time, or leave both empty.";
}

/** A time skipped or repeated by a clock change resolves as calendar events do. */
export function deadlineInstant(
  { date, time }: IDeadlineDraft,
  timeZone: string,
): string | null {
  if (!date || !time) return null;
  return Temporal.PlainDateTime.from(`${date}T${time}`)
    .toZonedDateTime(timeZone)
    .toInstant()
    .toString();
}

export function isOverdue(
  item: Pick<ITodoItem, "dueAt" | "completedAt">,
  now: Temporal.ZonedDateTime,
): boolean {
  return (
    item.completedAt === null &&
    item.dueAt !== null &&
    Temporal.Instant.compare(item.dueAt, now.toInstant()) < 0
  );
}

/** Earliest deadline first, undated last. */
export function byDeadline(
  a: Pick<ITodoItem, "dueAt">,
  b: Pick<ITodoItem, "dueAt">,
): number {
  if (!a.dueAt || !b.dueAt) return Number(!a.dueAt) - Number(!b.dueAt);
  return Temporal.Instant.compare(a.dueAt, b.dueAt);
}

/** "Due today, 5:00 PM" or "Overdue · May 13, 5:00 PM", in the zone of `now`. */
export function deadlineLabel(
  item: Pick<ITodoItem, "dueAt" | "completedAt">,
  now: Temporal.ZonedDateTime,
): string | null {
  if (!item.dueAt) return null;
  const due = Temporal.Instant.from(item.dueAt).toZonedDateTimeISO(
    now.timeZoneId,
  );
  const date = due.toPlainDate();
  const days = now.toPlainDate().until(date).days;
  const day =
    days === 0
      ? "today"
      : days === 1
        ? "tomorrow"
        : days === -1
          ? "yesterday"
          : formatShortDate(date);
  return `${isOverdue(item, now) ? "Overdue ·" : "Due"} ${day}, ${formatTime(due)}`;
}
