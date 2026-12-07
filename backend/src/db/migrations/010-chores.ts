export const choreMigration = {
  version: 10,
  name: "chores",
  sql: `
    CREATE TABLE chores (
      id uuid PRIMARY KEY,
      household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      title text NOT NULL CHECK (title = btrim(title) AND char_length(title) BETWEEN 1 AND 200),
      points integer NOT NULL DEFAULT 0 CHECK (points BETWEEN 0 AND 1000),
      schedule text NOT NULL CHECK (schedule IN ('fixed', 'after_completion', 'once')),
      rrule text CHECK (char_length(rrule) BETWEEN 1 AND 500),
      interval_days integer CHECK (interval_days BETWEEN 1 AND 365),
      starts_on date NOT NULL,
      assignment text NOT NULL CHECK (assignment IN ('fixed', 'rotate')),
      assignee_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      created_by uuid NOT NULL REFERENCES users(id),
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((schedule = 'fixed') = (rrule IS NOT NULL)),
      CHECK ((schedule = 'after_completion') = (interval_days IS NOT NULL)),
      CHECK (assignment = 'fixed' OR assignee_user_id IS NULL)
    );
    CREATE INDEX chores_household_idx ON chores(household_id) WHERE archived_at IS NULL;

    CREATE TABLE chore_rotation_members (
      chore_id uuid NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      position integer NOT NULL CHECK (position >= 0),
      PRIMARY KEY (chore_id, user_id),
      UNIQUE (chore_id, position)
    );

    CREATE TABLE chore_occurrences (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      chore_id uuid NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
      assignee_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      due_date date NOT NULL,
      status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'skipped')),
      resolved_at timestamptz,
      resolved_by uuid REFERENCES users(id),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((status = 'open') = (resolved_at IS NULL)),
      CHECK ((resolved_at IS NULL) = (resolved_by IS NULL))
    );
    CREATE UNIQUE INDEX chore_occurrences_open_idx ON chore_occurrences(chore_id) WHERE status = 'open';
    CREATE INDEX chore_occurrences_history_idx ON chore_occurrences(chore_id, due_date DESC);
  `,
} as const;
