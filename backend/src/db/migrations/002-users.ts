export const usersMigration = {
  version: 2,
  name: "users",
  sql: `
    CREATE TABLE users (
      id uuid PRIMARY KEY,
      household_id uuid REFERENCES households(id) ON DELETE SET NULL,
      email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254 AND email = lower(btrim(email))),
      password_hash text NOT NULL,
      display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 200),
      role text NOT NULL CHECK (role IN ('admin', 'member')),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (email)
    );
  `,
} as const;
