export const jobsMigration = {
  version: 11,
  name: "jobs",
  sql: `
    CREATE TABLE jobs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      kind text NOT NULL CHECK (char_length(kind) BETWEEN 1 AND 100),
      payload jsonb NOT NULL DEFAULT '{}',
      dedupe_key text UNIQUE CHECK (char_length(dedupe_key) BETWEEN 1 AND 200),
      run_at timestamptz NOT NULL DEFAULT now(),
      attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
      max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 50),
      locked_by text,
      locked_at timestamptz,
      last_error text,
      completed_at timestamptz,
      failed_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((locked_by IS NULL) = (locked_at IS NULL)),
      CHECK (completed_at IS NULL OR failed_at IS NULL)
    );
    CREATE INDEX jobs_ready_idx ON jobs(run_at)
      WHERE completed_at IS NULL AND failed_at IS NULL;
  `,
} as const;
