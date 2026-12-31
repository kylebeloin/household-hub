import type { ITodoItem, ITodoList } from "../../models/todo";
import type { ITodoRow } from "./ITodoRow";
import type { ITodoListRow } from "./ITodoListRow";

/** How long a completed item stays visible. */
export const recentlyCompletedWindow = "24 hours";

export const todoColumns = `id, list_id, title, assignee_user_id, created_by,
  completed_at, completed_by, created_at, updated_at, due_at`;

const listColumns =
  "id, household_id, name, is_default, created_at, updated_at";

export const todoSql = {
  assignee:
    "SELECT id FROM users WHERE id = $1 AND household_id = $2 FOR UPDATE",
  list: `SELECT ${todoColumns} FROM todo_items
    WHERE list_id IN (SELECT id FROM todo_lists WHERE household_id = $1)
      AND (completed_at IS NULL OR completed_at > now() - $2::interval)
    ORDER BY created_at, id`,
  listLists: `SELECT ${listColumns} FROM todo_lists
    WHERE household_id = $1
    ORDER BY is_default DESC, lower(name)`,
  createList: `INSERT INTO todo_lists (id, household_id, name)
    VALUES ($1, $2, $3)
    ON CONFLICT (household_id, lower(name)) DO NOTHING
    RETURNING ${listColumns}`,
  lockList: `SELECT is_default FROM todo_lists
    WHERE id = $1 AND household_id = $2 FOR UPDATE`,
  renameList: `UPDATE todo_lists SET name = $2, updated_at = now()
    WHERE id = $1 RETURNING ${listColumns}`,
  moveToDefault: `UPDATE todo_items SET
    list_id = (SELECT id FROM todo_lists WHERE household_id = $2 AND is_default),
    updated_at = now()
    WHERE list_id = $1`,
  deleteList: `DELETE FROM todo_lists WHERE id = $1 AND household_id = $2 AND NOT is_default`,
  create: `INSERT INTO todo_items (id, list_id, title, assignee_user_id, created_by, due_at)
    VALUES ($1, COALESCE($6::uuid, (SELECT id FROM todo_lists WHERE household_id = $2 AND is_default)),
      $3, $4, $5, $7) RETURNING ${todoColumns}`,
  lockItem: `SELECT id FROM todo_items WHERE id = $1
    AND list_id IN (SELECT id FROM todo_lists WHERE household_id = $2) FOR UPDATE`,
  update: `UPDATE todo_items SET
    title = COALESCE($2, title),
    list_id = COALESCE($8::uuid, list_id),
    assignee_user_id = CASE WHEN $3 THEN $4::uuid
      WHEN $5::boolean = false AND NOT EXISTS
        (SELECT 1 FROM users u WHERE u.id = todo_items.assignee_user_id AND u.household_id = $7)
        THEN NULL ELSE assignee_user_id END,
    completed_at = CASE WHEN $5::boolean IS NULL THEN completed_at
      WHEN $5 THEN COALESCE(completed_at, now()) ELSE NULL END,
    completed_by = CASE WHEN $5::boolean IS NULL THEN completed_by
      WHEN $5 THEN COALESCE(completed_by, $6::uuid) ELSE NULL END,
    due_at = CASE WHEN $9 THEN $10::timestamptz ELSE due_at END,
    updated_at = now()
    WHERE id = $1 RETURNING ${todoColumns}`,
  delete: `DELETE FROM todo_items WHERE id = $1
    AND list_id IN (SELECT id FROM todo_lists WHERE household_id = $2)`,
} as const;

export function todoItem(row: ITodoRow): ITodoItem {
  return {
    id: row.id,
    listId: row.list_id,
    title: row.title,
    assigneeUserId: row.assignee_user_id,
    dueAt: row.due_at?.toISOString() ?? null,
    createdBy: row.created_by,
    completedAt: row.completed_at?.toISOString() ?? null,
    completedBy: row.completed_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export function todoList(row: ITodoListRow): ITodoList {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    isDefault: row.is_default,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
