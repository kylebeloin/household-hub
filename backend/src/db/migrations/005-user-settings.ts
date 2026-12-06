export const userSettingsMigration = {
  version: 5,
  name: "user-settings",
  sql: `
    CREATE TABLE user_settings (
      user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      color text CHECK (color IS NULL OR color ~ '^#[0-9a-f]{6}$'),
      avatar_blob_key text,
      avatar_content_type text,
      timezone text CHECK (timezone IS NULL OR
        (timezone = btrim(timezone) AND char_length(timezone) BETWEEN 1 AND 255)),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((avatar_blob_key IS NULL) = (avatar_content_type IS NULL))
    )
  `,
} as const;
