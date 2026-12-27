export const jobCorrelationMigration = {
  version: 16,
  name: "job-correlation",
  sql: `
    ALTER TABLE jobs
      ADD COLUMN correlation_id text
        CHECK (correlation_id ~ '^[A-Za-z0-9-]{8,64}$');
  `,
} as const;
