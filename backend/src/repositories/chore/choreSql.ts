import type {
  IChore,
  IChoreDefinition,
  IChoreOccurrence,
  IDueChore,
} from "../../models/chore";
import type { IChoreOccurrenceRow, IChoreRow, IDueChoreRow } from "./IChoreRow";

/** The most resolved occurrences one history request returns. */
export const choreHistoryLimit = 50;

const choreColumns = `c.id, c.title, c.points, c.schedule, c.rrule,
  c.interval_days, to_char(c.starts_on, 'YYYY-MM-DD') AS starts_on,
  c.assignment, c.assignee_user_id, c.created_by, c.created_at, c.updated_at`;

const occurrenceColumns = `o.id, o.chore_id, o.assignee_user_id,
  to_char(o.due_date, 'YYYY-MM-DD') AS due_date, o.status, o.resolved_at,
  o.resolved_by, o.created_at, o.updated_at`;

export const choreSql = {
  today: `SELECT to_char((now() AT TIME ZONE timezone)::date, 'YYYY-MM-DD') AS today
    FROM households WHERE id = $1`,
  members: `SELECT id FROM users WHERE household_id = $1 AND id = ANY($2::uuid[]) FOR UPDATE`,
  list: `SELECT ${choreColumns} FROM chores c
    WHERE c.household_id = $1 AND c.archived_at IS NULL
    ORDER BY lower(c.title), c.id`,
  lockChore: `SELECT ${choreColumns} FROM chores c
    WHERE c.id = $1 AND c.household_id = $2 AND c.archived_at IS NULL FOR UPDATE`,
  rotations: `SELECT chore_id, user_id FROM chore_rotation_members
    WHERE chore_id = ANY($1::uuid[]) ORDER BY chore_id, position`,
  openOccurrences: `SELECT ${occurrenceColumns} FROM chore_occurrences o
    WHERE o.chore_id = ANY($1::uuid[]) AND o.status = 'open'`,
  create: `INSERT INTO chores (id, household_id, title, points, schedule, rrule,
      interval_days, starts_on, assignment, assignee_user_id, created_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
  update: `UPDATE chores SET title = $2, points = $3, schedule = $4, rrule = $5,
      interval_days = $6, starts_on = $7, assignment = $8, assignee_user_id = $9,
      updated_at = now()
    WHERE id = $1`,
  archive: `UPDATE chores SET archived_at = now(), updated_at = now()
    WHERE id = $1 AND household_id = $2 AND archived_at IS NULL RETURNING id`,
  clearRotation: "DELETE FROM chore_rotation_members WHERE chore_id = $1",
  addRotation: `INSERT INTO chore_rotation_members (chore_id, user_id, position)
    SELECT $1, user_id, position - 1
    FROM unnest($2::uuid[]) WITH ORDINALITY AS member(user_id, position)`,
  deleteOpen:
    "DELETE FROM chore_occurrences WHERE chore_id = $1 AND status = 'open'",
  createOccurrence: `INSERT INTO chore_occurrences (chore_id, assignee_user_id, due_date)
    VALUES ($1, $2, $3)`,
  due: `SELECT ${occurrenceColumns}, c.title, c.points
    FROM chore_occurrences o
    JOIN chores c ON c.id = o.chore_id
    JOIN households h ON h.id = c.household_id
    WHERE c.household_id = $1 AND c.archived_at IS NULL
      AND ((o.status = 'open' AND o.due_date <= (now() AT TIME ZONE h.timezone)::date)
        OR ($2::boolean AND o.status = 'done'
          AND (o.resolved_at AT TIME ZONE h.timezone)::date = (now() AT TIME ZONE h.timezone)::date))
    ORDER BY o.due_date, lower(c.title), o.id`,
  lockOccurrence: `SELECT ${occurrenceColumns} FROM chore_occurrences o
    JOIN chores c ON c.id = o.chore_id
    WHERE o.id = $1 AND c.household_id = $2 AND c.archived_at IS NULL
    FOR UPDATE OF o, c`,
  resolve: `UPDATE chore_occurrences o SET status = $2, resolved_at = now(),
      resolved_by = $3, updated_at = now()
    WHERE o.id = $1 RETURNING ${occurrenceColumns}`,
  latestResolved: `SELECT o.id FROM chore_occurrences o
    WHERE o.chore_id = $1 AND o.status <> 'open'
    ORDER BY o.resolved_at DESC, o.id DESC LIMIT 1`,
  reopen: `UPDATE chore_occurrences o SET status = 'open', resolved_at = NULL,
      resolved_by = NULL, assignee_user_id = CASE WHEN EXISTS
        (SELECT 1 FROM users u WHERE u.id = o.assignee_user_id AND u.household_id = $2)
        THEN o.assignee_user_id ELSE NULL END, updated_at = now()
    WHERE o.id = $1 RETURNING ${occurrenceColumns}`,
  history: `SELECT ${occurrenceColumns} FROM chore_occurrences o
    JOIN chores c ON c.id = o.chore_id
    WHERE o.chore_id = $1 AND c.household_id = $2 AND o.status <> 'open'
    ORDER BY o.resolved_at DESC, o.id DESC LIMIT $3`,
} as const;

export function choreOccurrence(row: IChoreOccurrenceRow): IChoreOccurrence {
  return {
    id: row.id,
    choreId: row.chore_id,
    assigneeUserId: row.assignee_user_id,
    dueDate: row.due_date,
    status: row.status,
    resolvedAt: row.resolved_at?.toISOString() ?? null,
    resolvedBy: row.resolved_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export function dueChore(row: IDueChoreRow): IDueChore {
  return { ...choreOccurrence(row), title: row.title, points: row.points };
}

export function choreDefinition(
  row: IChoreRow,
  rotationUserIds: string[],
): IChoreDefinition {
  return {
    schedule: row.schedule,
    rrule: row.rrule,
    intervalDays: row.interval_days,
    startsOn: row.starts_on,
    assignment: row.assignment,
    assigneeUserId: row.assignee_user_id,
    rotationUserIds,
  };
}

export function chore(
  row: IChoreRow,
  rotationUserIds: string[],
  next: IChoreOccurrence | null,
): IChore {
  return {
    id: row.id,
    title: row.title,
    points: row.points,
    ...choreDefinition(row, rotationUserIds),
    createdBy: row.created_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    next,
  };
}
