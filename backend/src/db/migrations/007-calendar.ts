export const calendarMigration = {
  version: 7,
  name: "calendar",
  sql: `
    CREATE TABLE calendars (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 100),
      color text NOT NULL CHECK (color ~ '^#[0-9a-f]{6}$'),
      source text NOT NULL DEFAULT 'local' CHECK (source IN ('local', 'external')),
      read_only boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX calendars_household_id_idx ON calendars(household_id);

    CREATE TABLE events (
      id uuid PRIMARY KEY,
      calendar_id uuid NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
      title text NOT NULL CHECK (title = btrim(title) AND char_length(title) BETWEEN 1 AND 200),
      location text CHECK (location IS NULL OR
        (location = btrim(location) AND char_length(location) BETWEEN 1 AND 500)),
      all_day boolean NOT NULL,
      starts_at timestamptz,
      ends_at timestamptz,
      start_date date,
      end_date date,
      timezone text NOT NULL CHECK (timezone = btrim(timezone) AND char_length(timezone) BETWEEN 1 AND 255),
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK (CASE WHEN all_day
        THEN starts_at IS NULL AND ends_at IS NULL
          AND start_date IS NOT NULL AND end_date IS NOT NULL AND end_date > start_date
        ELSE start_date IS NULL AND end_date IS NULL
          AND starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at > starts_at
      END)
    );
    CREATE INDEX events_calendar_starts_at_idx ON events(calendar_id, starts_at);
    CREATE INDEX events_calendar_start_date_idx ON events(calendar_id, start_date);

    CREATE TABLE event_attendees (
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (event_id, user_id)
    );
    CREATE INDEX event_attendees_user_id_idx ON event_attendees(user_id);

    CREATE TABLE user_calendar_preferences (
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      calendar_id uuid NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
      hidden boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, calendar_id)
    );
    CREATE INDEX user_calendar_preferences_calendar_id_idx ON user_calendar_preferences(calendar_id);
  `,
} as const;
