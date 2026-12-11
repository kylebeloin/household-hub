export const accountSecurityMigration = {
  version: 14,
  name: "account-security",
  sql: `
    ALTER TABLE users ADD COLUMN session_version integer NOT NULL DEFAULT 0
      CHECK (session_version >= 0);
  `,
} as const;
