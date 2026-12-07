import type { IGroceryItem, IGroceryList } from "../../models/grocery";
import type { IGroceryItemRow, IGroceryListRow } from "./IGroceryRow";

/** The most lists one search returns. */
export const groceryListSearchLimit = 50;

const listSelect = `SELECT l.id, l.name, l.tag, l.created_by, l.completed_at,
    l.completed_by, l.created_at, l.updated_at,
    count(i.id)::int AS item_count, count(i.checked_at)::int AS checked_count
  FROM grocery_lists l LEFT JOIN grocery_items i ON i.list_id = l.id`;

const itemColumns = `id, list_id, name, quantity, category, added_by,
  checked_at, checked_by, created_at, updated_at`;

export const grocerySql = {
  search: `${listSelect}
    WHERE l.household_id = $1
      AND (l.completed_at IS NOT NULL) = $2
      AND ($3::text IS NULL
        OR position(lower($3) IN lower(l.name)) > 0
        OR position(lower($3) IN coalesce(l.tag, '')) > 0)
      AND ($4::text IS NULL OR l.tag = $4)
    GROUP BY l.id
    ORDER BY coalesce(l.completed_at, l.created_at) DESC, l.id
    LIMIT $5`,
  tags: `SELECT tag FROM grocery_lists
    WHERE household_id = $1 AND tag IS NOT NULL
    GROUP BY tag ORDER BY max(created_at) DESC, tag`,
  list: `${listSelect} WHERE l.id = $1 GROUP BY l.id`,
  items: `SELECT ${itemColumns} FROM grocery_items
    WHERE list_id = $1 ORDER BY created_at, id`,
  lockList: `SELECT completed_at FROM grocery_lists
    WHERE id = $1 AND household_id = $2 FOR UPDATE`,
  copySource:
    "SELECT id FROM grocery_lists WHERE id = $1 AND household_id = $2",
  createList: `INSERT INTO grocery_lists (id, household_id, name, tag, created_by)
    VALUES ($1, $2, $3, $4, $5)`,
  // Spaces copied rows a microsecond apart so they keep the source's order.
  copyItems: `INSERT INTO grocery_items
      (id, list_id, name, quantity, category, added_by, created_at, updated_at)
    SELECT gen_random_uuid(), $1, name, quantity, category, $2,
      now() + n * interval '1 microsecond', now()
    FROM (SELECT name, quantity, category,
        row_number() OVER (ORDER BY created_at, id) AS n
      FROM grocery_items WHERE list_id = $3) source`,
  updateList: `UPDATE grocery_lists SET
    name = COALESCE($2, name),
    tag = CASE WHEN $3 THEN $4::text ELSE tag END,
    completed_at = CASE WHEN $5::boolean IS NULL THEN completed_at
      WHEN $5 THEN COALESCE(completed_at, now()) ELSE NULL END,
    completed_by = CASE WHEN $5::boolean IS NULL THEN completed_by
      WHEN $5 THEN COALESCE(completed_by, $6::uuid) ELSE NULL END,
    updated_at = now()
    WHERE id = $1`,
  deleteList: "DELETE FROM grocery_lists WHERE id = $1 AND household_id = $2",
  createItem: `INSERT INTO grocery_items
      (id, list_id, name, quantity, category, added_by)
    VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${itemColumns}`,
  lockItem:
    "SELECT id FROM grocery_items WHERE id = $1 AND list_id = $2 FOR UPDATE",
  updateItem: `UPDATE grocery_items SET
    name = COALESCE($2, name),
    quantity = CASE WHEN $3 THEN $4::text ELSE quantity END,
    category = CASE WHEN $5 THEN $6::text ELSE category END,
    checked_at = CASE WHEN $7::boolean IS NULL THEN checked_at
      WHEN $7 THEN COALESCE(checked_at, now()) ELSE NULL END,
    checked_by = CASE WHEN $7::boolean IS NULL THEN checked_by
      WHEN $7 THEN COALESCE(checked_by, $8::uuid) ELSE NULL END,
    updated_at = now()
    WHERE id = $1 RETURNING ${itemColumns}`,
  deleteItem: "DELETE FROM grocery_items WHERE id = $1 AND list_id = $2",
} as const;

export function groceryList(row: IGroceryListRow): IGroceryList {
  return {
    id: row.id,
    name: row.name,
    tag: row.tag,
    createdBy: row.created_by,
    completedAt: row.completed_at?.toISOString() ?? null,
    completedBy: row.completed_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    itemCount: row.item_count,
    checkedCount: row.checked_count,
  };
}

export function groceryItem(row: IGroceryItemRow): IGroceryItem {
  return {
    id: row.id,
    listId: row.list_id,
    name: row.name,
    quantity: row.quantity,
    category: row.category,
    addedBy: row.added_by,
    checkedAt: row.checked_at?.toISOString() ?? null,
    checkedBy: row.checked_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
