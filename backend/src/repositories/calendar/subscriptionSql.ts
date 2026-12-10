import type { IImportedEvent } from "../../calendar";
import type { ICalendarSubscription } from "../../models/calendar";
import { calendarColumns } from "./calendarSql";

export interface ICalendarSubscriptionRow {
  id: string;
  calendar_id: string;
  created_by: string | null;
  attendee_user_ids: string[];
  last_synced_at: Date | null;
  last_error: string | null;
  created_at: Date;
}

// Attendees who have since left the household are not reported.
const subscriptionColumns = `s.id, s.calendar_id, s.created_by, s.last_synced_at,
  s.last_error, s.created_at,
  COALESCE((SELECT json_agg(a.user_id ORDER BY a.user_id)
    FROM calendar_subscription_attendees a
    JOIN users u ON u.id = a.user_id
    JOIN calendars ac ON ac.id = s.calendar_id AND ac.household_id = u.household_id
    WHERE a.subscription_id = s.id), '[]'::json) AS attendee_user_ids`;

export const subscriptionSql = {
  householdZone: "SELECT timezone FROM households WHERE id = $1",
  list: `SELECT ${subscriptionColumns} FROM calendar_subscriptions s
    JOIN calendars c ON c.id = s.calendar_id
    WHERE c.household_id = $1 ORDER BY s.created_at, s.id`,
  createCalendar: `INSERT INTO calendars
      (id, household_id, owner_user_id, name, color, source, read_only)
    VALUES ($1, $2, $3, $4, $5, 'external', true) RETURNING ${calendarColumns}`,
  create: `INSERT INTO calendar_subscriptions (id, calendar_id, created_by, encrypted_url)
    VALUES ($1, $2, $3, $4)`,
  get: `SELECT ${subscriptionColumns} FROM calendar_subscriptions s WHERE s.id = $1`,
  lockInHousehold: `SELECT s.calendar_id FROM calendar_subscriptions s
    JOIN calendars c ON c.id = s.calendar_id
    WHERE s.id = $1 AND c.household_id = $2 FOR UPDATE OF s`,
  members: `SELECT id FROM users WHERE id = ANY($1::uuid[]) AND household_id = $2
    FOR KEY SHARE`,
  clearAttendees:
    "DELETE FROM calendar_subscription_attendees WHERE subscription_id = $1",
  addAttendees: `INSERT INTO calendar_subscription_attendees (subscription_id, user_id)
    SELECT $1, unnest($2::uuid[])`,
  // Every imported event gets exactly the subscription's attendees.
  dropEventAttendees: `DELETE FROM event_attendees a USING events e
    WHERE a.event_id = e.id AND e.calendar_id = $1
      AND NOT EXISTS (SELECT 1 FROM calendar_subscription_attendees s
        WHERE s.subscription_id = $2 AND s.user_id = a.user_id)`,
  addEventAttendees: `INSERT INTO event_attendees (event_id, user_id)
    SELECT e.id, s.user_id FROM events e
    JOIN calendar_subscription_attendees s ON s.subscription_id = $2
    WHERE e.calendar_id = $1
    ON CONFLICT DO NOTHING`,
  feed: `SELECT s.id, s.encrypted_url, h.timezone FROM calendar_subscriptions s
    JOIN calendars c ON c.id = s.calendar_id
    JOIN households h ON h.id = c.household_id
    WHERE ($1::uuid IS NULL OR s.id = $1) AND ($2::uuid IS NULL OR c.household_id = $2)
    ORDER BY s.created_at, s.id`,
  lock: `SELECT s.calendar_id, h.timezone FROM calendar_subscriptions s
    JOIN calendars c ON c.id = s.calendar_id
    JOIN households h ON h.id = c.household_id
    WHERE s.id = $1 FOR UPDATE OF s`,
  // Rows are only rewritten when something changed, so unchanged events keep their updated_at.
  upsertEvents: `INSERT INTO events (id, calendar_id, remote_id, title, location,
      all_day, starts_at, ends_at, start_date, end_date, timezone)
    SELECT gen_random_uuid(), $1, i.remote_id, i.title, i.location, i.all_day,
      i.starts_at, i.ends_at, i.start_date, i.end_date, $2
    FROM unnest($3::text[], $4::text[], $5::text[], $6::boolean[],
      $7::timestamptz[], $8::timestamptz[], $9::date[], $10::date[])
      AS i(remote_id, title, location, all_day, starts_at, ends_at, start_date, end_date)
    ON CONFLICT (calendar_id, remote_id) DO UPDATE SET
      title = EXCLUDED.title, location = EXCLUDED.location,
      all_day = EXCLUDED.all_day, starts_at = EXCLUDED.starts_at,
      ends_at = EXCLUDED.ends_at, start_date = EXCLUDED.start_date,
      end_date = EXCLUDED.end_date, timezone = EXCLUDED.timezone,
      updated_at = now()
    WHERE (events.title, events.location, events.all_day, events.starts_at,
        events.ends_at, events.start_date, events.end_date, events.timezone)
      IS DISTINCT FROM (EXCLUDED.title, EXCLUDED.location, EXCLUDED.all_day,
        EXCLUDED.starts_at, EXCLUDED.ends_at, EXCLUDED.start_date,
        EXCLUDED.end_date, EXCLUDED.timezone)`,
  deleteMissing: `DELETE FROM events WHERE calendar_id = $1
    AND (remote_id IS NULL OR NOT (remote_id = ANY($2::text[])))`,
  succeeded: `UPDATE calendar_subscriptions s
    SET last_synced_at = now(), last_error = NULL, updated_at = now()
    WHERE s.id = $1 RETURNING ${subscriptionColumns}`,
  failed: `UPDATE calendar_subscriptions s
    SET last_error = $2, updated_at = now()
    WHERE s.id = $1 RETURNING ${subscriptionColumns}`,
} as const;

export function calendarSubscription(
  row: ICalendarSubscriptionRow,
): ICalendarSubscription {
  return {
    id: row.id,
    calendarId: row.calendar_id,
    createdBy: row.created_by,
    attendeeUserIds: row.attendee_user_ids,
    lastSyncedAt: row.last_synced_at?.toISOString() ?? null,
    lastError: row.last_error,
    createdAt: row.created_at.toISOString(),
  };
}

/** Column arrays for `upsertEvents`, one entry per event; a repeated remote id keeps its last event. */
export function eventColumns(events: readonly IImportedEvent[]) {
  const unique = [
    ...new Map(events.map((event) => [event.remoteId, event])).values(),
  ];
  return [
    unique.map((event) => event.remoteId),
    unique.map((event) => event.title),
    unique.map((event) => event.location),
    unique.map((event) => event.allDay),
    unique.map((event) => (event.allDay ? null : event.startsAt)),
    unique.map((event) => (event.allDay ? null : event.endsAt)),
    unique.map((event) => (event.allDay ? event.startDate : null)),
    unique.map((event) => (event.allDay ? event.endDate : null)),
  ] as const;
}
