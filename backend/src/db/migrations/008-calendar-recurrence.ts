export const calendarRecurrenceMigration = {
  version: 8,
  name: "calendar-recurrence",
  sql: `
    ALTER TABLE events
      ADD COLUMN rrule text CHECK (rrule IS NULL OR char_length(rrule) BETWEEN 1 AND 500),
      ADD COLUMN recurrence_until timestamptz,
      ADD CHECK (rrule IS NOT NULL OR recurrence_until IS NULL);
    CREATE INDEX events_recurring_idx ON events(calendar_id) WHERE rrule IS NOT NULL;

    CREATE TABLE event_exceptions (
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      original_start text NOT NULL CHECK (original_start ~
        '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z)?$'),
      cancelled boolean NOT NULL DEFAULT false,
      override jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (event_id, original_start),
      CHECK (cancelled = (override IS NULL))
    );
  `,
} as const;
