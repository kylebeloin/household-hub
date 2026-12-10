export const calendarSubscriptionsMigration = {
  version: 12,
  name: "calendar-subscriptions",
  sql: `
    ALTER TABLE events
      ADD COLUMN remote_id text CHECK (remote_id IS NULL OR char_length(remote_id) BETWEEN 1 AND 1000),
      ADD CONSTRAINT events_calendar_remote_id_key UNIQUE (calendar_id, remote_id);

    CREATE TABLE calendar_subscriptions (
      id uuid PRIMARY KEY,
      calendar_id uuid NOT NULL UNIQUE REFERENCES calendars(id) ON DELETE CASCADE,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      encrypted_url bytea NOT NULL,
      last_synced_at timestamptz,
      last_error text CHECK (last_error IS NULL OR char_length(last_error) BETWEEN 1 AND 500),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `,
} as const;
