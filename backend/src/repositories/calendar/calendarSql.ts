import type { CalendarEvent, ICalendar } from "../../models/calendar";
import type { ICalendarEventRow } from "./ICalendarEventRow";
import type { ICalendarRow } from "./ICalendarRow";

/** What a household's first calendar is called; it is created the first time calendars are listed. */
export const defaultCalendar = { name: "Family", color: "#3b82f6" } as const;

export const calendarColumns = `id, household_id, owner_user_id, name, color, source,
  read_only, created_at, updated_at`;

// Attendees who have since left the household are not reported.
const eventColumns = `e.id, e.calendar_id, e.title, e.location, e.all_day,
  e.starts_at, e.ends_at,
  to_char(e.start_date, 'YYYY-MM-DD') AS start_date,
  to_char(e.end_date, 'YYYY-MM-DD') AS end_date,
  e.timezone, e.rrule, e.created_by, e.created_at, e.updated_at,
  COALESCE((SELECT json_agg(a.user_id ORDER BY a.user_id)
    FROM event_attendees a JOIN users u ON u.id = a.user_id
    WHERE a.event_id = e.id AND u.household_id = c.household_id), '[]'::json)
    AS attendee_user_ids`;

export const calendarSql = {
  // Serializes concurrent first reads so only one default calendar is created.
  lockHousehold: "SELECT id FROM households WHERE id = $1 FOR NO KEY UPDATE",
  ensureDefault: `INSERT INTO calendars (household_id, name, color)
    SELECT $1, $2, $3
    WHERE NOT EXISTS (SELECT 1 FROM calendars WHERE household_id = $1)`,
  list: `SELECT ${calendarColumns} FROM calendars WHERE household_id = $1
    ORDER BY created_at, id`,
  member: "SELECT id FROM users WHERE id = $1 AND household_id = $2 FOR UPDATE",
  create: `INSERT INTO calendars (id, household_id, owner_user_id, name, color)
    VALUES ($1, $2, $3, $4, $5) RETURNING ${calendarColumns}`,
  update: `UPDATE calendars SET
    name = COALESCE($3, name),
    color = COALESCE($4, color),
    owner_user_id = CASE WHEN $5 THEN $6::uuid ELSE owner_user_id END,
    updated_at = now()
    WHERE id = $1 AND household_id = $2 RETURNING ${calendarColumns}`,
  delete: "DELETE FROM calendars WHERE id = $1 AND household_id = $2",
} as const;

export const calendarEventSql = {
  lockCalendar: `SELECT read_only FROM calendars WHERE id = $1 AND household_id = $2
    FOR KEY SHARE`,
  lockEvent: `SELECT c.read_only, e.updated_at FROM events e
    JOIN calendars c ON c.id = e.calendar_id
    WHERE e.id = $1 AND c.household_id = $2 FOR UPDATE OF e`,
  attendees: `SELECT id FROM users WHERE id = ANY($1::uuid[]) AND household_id = $2
    FOR KEY SHARE`,
  // A series overlaps from its start to the end of its last occurrence; all-day dates are midnight in the event's zone.
  list: `SELECT ${eventColumns} FROM events e JOIN calendars c ON c.id = e.calendar_id
    WHERE c.household_id = $1
      AND ($4::uuid[] IS NULL OR e.calendar_id = ANY($4::uuid[]))
      AND COALESCE(e.starts_at, e.start_date::timestamp AT TIME ZONE e.timezone) < $3
      AND CASE WHEN e.rrule IS NULL
        THEN COALESCE(e.ends_at, e.end_date::timestamp AT TIME ZONE e.timezone) > $2
        ELSE e.recurrence_until IS NULL OR e.recurrence_until > $2 END
    ORDER BY e.id`,
  get: `SELECT ${eventColumns} FROM events e JOIN calendars c ON c.id = e.calendar_id
    WHERE e.id = $1 AND c.household_id = $2`,
  create: `INSERT INTO events (id, calendar_id, title, location, all_day,
      starts_at, ends_at, start_date, end_date, timezone, rrule, recurrence_until,
      created_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
      COALESCE($10, (SELECT timezone FROM households WHERE id = $13)), $11, $12, $14)`,
  // Exceptions are keyed by occurrence start, so they cannot survive a change of schedule.
  dropRescheduledExceptions: `DELETE FROM event_exceptions x USING events e
    WHERE x.event_id = e.id AND e.id = $1
      AND (e.all_day, e.starts_at, e.ends_at, e.start_date, e.end_date, e.timezone, e.rrule)
        IS DISTINCT FROM ($2::boolean, $3::timestamptz, $4::timestamptz, $5::date,
          $6::date, COALESCE($7, e.timezone), $8::text)`,
  replace: `UPDATE events SET calendar_id = $2, title = $3, location = $4,
    all_day = $5, starts_at = $6, ends_at = $7, start_date = $8, end_date = $9,
    timezone = COALESCE($10, timezone), rrule = $11, recurrence_until = $12,
    updated_at = now()
    WHERE id = $1`,
  clearAttendees: "DELETE FROM event_attendees WHERE event_id = $1",
  addAttendees: `INSERT INTO event_attendees (event_id, user_id)
    SELECT $1, unnest($2::uuid[])`,
  delete: "DELETE FROM events WHERE id = $1",
  exceptions: `SELECT event_id, original_start, cancelled, override
    FROM event_exceptions WHERE event_id = ANY($1::uuid[])`,
  setException: `INSERT INTO event_exceptions (event_id, original_start, cancelled, override)
    VALUES ($1, $2, $3, $4::jsonb)
    ON CONFLICT (event_id, original_start) DO UPDATE SET
      cancelled = EXCLUDED.cancelled, override = EXCLUDED.override, updated_at = now()`,
  cut: `UPDATE events SET rrule = $2, recurrence_until = $3, updated_at = now()
    WHERE id = $1`,
  dropExceptionsFrom: `DELETE FROM event_exceptions
    WHERE event_id = $1 AND original_start >= $2`,
} as const;

export function calendar(row: ICalendarRow): ICalendar {
  return {
    id: row.id,
    householdId: row.household_id,
    ownerUserId: row.owner_user_id,
    name: row.name,
    color: row.color,
    source: row.source,
    readOnly: row.read_only,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export function calendarEvent(row: ICalendarEventRow): CalendarEvent {
  const fields = {
    id: row.id,
    calendarId: row.calendar_id,
    title: row.title,
    location: row.location,
    timezone: row.timezone,
    rrule: row.rrule,
    attendeeUserIds: row.attendee_user_ids,
    createdBy: row.created_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
  if (row.all_day && row.start_date && row.end_date) {
    return {
      ...fields,
      allDay: true,
      startDate: row.start_date,
      endDate: row.end_date,
    };
  }
  if (!row.all_day && row.starts_at && row.ends_at) {
    return {
      ...fields,
      allDay: false,
      startsAt: row.starts_at.toISOString(),
      endsAt: row.ends_at.toISOString(),
    };
  }
  throw new Error(`Event ${row.id} violates its time constraint`);
}
