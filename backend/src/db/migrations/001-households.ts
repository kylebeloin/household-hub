export const initialHouseholdsMigration = {
  version: 1,
  name: "households",
  sql: `
    CREATE TABLE households (
      id uuid PRIMARY KEY,
      name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 200),
      timezone text NOT NULL CHECK (char_length(btrim(timezone)) BETWEEN 1 AND 255)
    )
  `,
} as const;
