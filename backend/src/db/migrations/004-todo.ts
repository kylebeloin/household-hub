export const todoMigration = {
  version: 4,
  name: "todo",
  sql: `
    CREATE TABLE todo_lists (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      household_id uuid NOT NULL UNIQUE REFERENCES households(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    INSERT INTO todo_lists (household_id) SELECT id FROM households;

    CREATE TABLE todo_items (
      id uuid PRIMARY KEY,
      list_id uuid NOT NULL REFERENCES todo_lists(id) ON DELETE CASCADE,
      title text NOT NULL CHECK (title = btrim(title) AND char_length(title) BETWEEN 1 AND 200),
      assignee_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      created_by uuid NOT NULL REFERENCES users(id),
      completed_at timestamptz,
      completed_by uuid REFERENCES users(id),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((completed_at IS NULL) = (completed_by IS NULL))
    );
    CREATE INDEX todo_items_list_id_idx ON todo_items(list_id);
  `,
} as const;
