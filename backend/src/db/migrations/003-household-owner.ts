export const householdOwnerMigration = {
  version: 3,
  name: "household-owner",
  sql: `
    ALTER TABLE households
      ADD COLUMN owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
  `,
} as const;
