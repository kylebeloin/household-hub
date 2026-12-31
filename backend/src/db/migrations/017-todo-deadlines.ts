export const todoDeadlinesMigration = {
  version: 17,
  name: "todo-deadlines",
  sql: `
    ALTER TABLE todo_items ADD COLUMN due_at timestamptz;
  `,
} as const;
