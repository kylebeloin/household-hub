import type { ITodoItem } from "../../models/todo";
import type { ITodoRow } from "./ITodoRow";

/** How long a completed item stays in the default list. */
export const recentlyCompletedWindow = "24 hours";

export const todoColumns = `id, list_id, title, assignee_user_id, created_by,
  completed_at, completed_by, created_at, updated_at`;

export const todoSql = {
  assignee:
    "SELECT id FROM users WHERE id = $1 AND household_id = $2 FOR UPDATE",
  // A household's list is created with its first item, so no other feature has to know about it.
  ensureList: `INSERT INTO todo_lists (household_id) VALUES ($1)
    ON CONFLICT (household_id) DO UPDATE SET household_id = EXCLUDED.household_id
    RETURNING id`,
  list: `SELECT ${todoColumns} FROM todo_items
    WHERE list_id = (SELECT id FROM todo_lists WHERE household_id = $1)
      AND (completed_at IS NULL OR completed_at > now() - $2::interval)
    ORDER BY created_at, id`,
  create: `INSERT INTO todo_items (id, list_id, title, assignee_user_id, created_by)
    VALUES ($1, $2, $3, $4, $5) RETURNING ${todoColumns}`,
  lockItem: `SELECT id FROM todo_items WHERE id = $1
    AND list_id = (SELECT id FROM todo_lists WHERE household_id = $2) FOR UPDATE`,
  update: `UPDATE todo_items SET
    title = COALESCE($2, title),
    assignee_user_id = CASE WHEN $3 THEN $4::uuid
      WHEN $5::boolean = false AND NOT EXISTS
        (SELECT 1 FROM users u WHERE u.id = todo_items.assignee_user_id AND u.household_id = $7)
        THEN NULL ELSE assignee_user_id END,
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
