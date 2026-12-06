import type { ITodoItem } from "../../models/todo";

export interface ITodoRow {
  id: string;
  list_id: string;
  title: string;
  assignee_user_id: string | null;
  created_by: string;
  completed_at: Date | null;
  completed_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export const todoColumns = `id, list_id, title, assignee_user_id, created_by,
  completed_at, completed_by, created_at, updated_at`;

export const todoSql = {
  assignee:
    "SELECT id FROM users WHERE id = $1 AND household_id = $2 FOR UPDATE",
  listId: "SELECT id FROM todo_lists WHERE household_id = $1",
  list: `SELECT ${todoColumns} FROM todo_items
    WHERE list_id = (SELECT id FROM todo_lists WHERE household_id = $1)
      AND ((completed_at IS NOT NULL) = $2)
      AND ($3::text IS NULL OR ($3 = 'me' AND assignee_user_id = $4)
        OR ($3 = 'unassigned' AND assignee_user_id IS NULL))
    ORDER BY created_at, id`,
  create: `INSERT INTO todo_items (id, list_id, title, assignee_user_id, created_by)
    VALUES ($1, $2, $3, $4, $5) RETURNING ${todoColumns}`,
  lockItem: `SELECT id FROM todo_items WHERE id = $1
    AND list_id = (SELECT id FROM todo_lists WHERE household_id = $2) FOR UPDATE`,
  update: `UPDATE todo_items SET
    title = COALESCE($2, title),
    assignee_user_id = CASE WHEN $3 THEN $4::uuid ELSE assignee_user_id END,
    completed_at = CASE WHEN $5::boolean IS NULL THEN completed_at
      WHEN $5 THEN COALESCE(completed_at, now()) ELSE NULL END,
    completed_by = CASE WHEN $5::boolean IS NULL THEN completed_by
      WHEN $5 THEN COALESCE(completed_by, $6::uuid) ELSE NULL END,
    updated_at = now()
    WHERE id = $1 RETURNING ${todoColumns}`,
  delete: `DELETE FROM todo_items WHERE id = $1
    AND list_id = (SELECT id FROM todo_lists WHERE household_id = $2)`,
} as const;

export function todoItem(row: ITodoRow): ITodoItem {
  return {
    id: row.id,
    listId: row.list_id,
    title: row.title,
    assigneeUserId: row.assignee_user_id,
    createdBy: row.created_by,
    completedAt: row.completed_at?.toISOString() ?? null,
    completedBy: row.completed_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
