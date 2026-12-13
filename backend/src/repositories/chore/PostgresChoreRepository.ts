import type { PoolClient } from "pg";
import { NotFoundError, type DomainError } from "../../errors";
import {
  ChoreAssignment,
  ChoreOccurrenceStatus,
  type IChore,
  type IChoreInput,
  type IChoreOccurrence,
  type IChorePlan,
  type IDueChore,
} from "../../models/chore";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import {
  chore,
  choreHistoryLimit,
  choreOccurrence,
  choreSql,
  dueChore,
} from "./choreSql";
import {
  ChoreAlreadyResolvedError,
  ChoreNotReopenableError,
  InvalidChoreMemberError,
} from "./errors";
import type { IChorePlanner } from "./IChorePlanner";
import type { IChoreRepository } from "./IChoreRepository";
import type { IChoreOccurrenceRow, IChoreRow, IDueChoreRow } from "./IChoreRow";

async function today(client: PoolClient, householdId: string | null) {
  const result = await client.query<{ today: string }>(choreSql.today, [
    householdId,
  ]);
  return result.rows[0].today;
}

async function validateMembers(
  client: PoolClient,
  householdId: string | null,
  data: IChoreInput,
): Promise<InvalidChoreMemberError | null> {
  const ids = [
    ...data.rotationUserIds,
    ...(data.assigneeUserId ? [data.assigneeUserId] : []),
  ];
  if (!ids.length) return null;
  const result = await client.query(choreSql.members, [householdId, ids]);
  return result.rowCount === new Set(ids).size
    ? null
    : new InvalidChoreMemberError();
}

/** Each chore with its rotation and open occurrence. */
async function hydrate(
  client: PoolClient,
  rows: IChoreRow[],
): Promise<IChore[]> {
  const ids = rows.map((row) => row.id);
  const rotations = await client.query<{ chore_id: string; user_id: string }>(
    choreSql.rotations,
    [ids],
  );
  const open = await client.query<IChoreOccurrenceRow>(
    choreSql.openOccurrences,
    [ids],
  );
  const members = new Map<string, string[]>();
  for (const { chore_id, user_id } of rotations.rows) {
    members.set(chore_id, [...(members.get(chore_id) ?? []), user_id]);
  }
  const next = new Map(open.rows.map((row) => [row.chore_id, row]));
  return rows.map((row) => {
    const occurrence = next.get(row.id);
    return chore(
      row,
      members.get(row.id) ?? [],
      occurrence ? choreOccurrence(occurrence) : null,
    );
  });
}

async function lockChore(
  client: PoolClient,
  id: string,
  householdId: string | null,
): Promise<IChore | null> {
  const result = await client.query<IChoreRow>(choreSql.lockChore, [
    id,
    householdId,
  ]);
  if (!result.rows[0]) return null;
  return (await hydrate(client, result.rows))[0];
}

/** Reads a chore this transaction created or locked. */
async function readChore(
  client: PoolClient,
  id: string,
  householdId: string | null,
): Promise<IChore> {
  const found = await lockChore(client, id, householdId);
  if (!found) throw new Error(`Chore ${id} vanished inside its transaction`);
  return found;
}

async function saveDefinition(
  client: PoolClient,
  id: string,
  data: IChoreInput,
) {
  await client.query(choreSql.clearRotation, [id]);
  if (data.assignment === ChoreAssignment.Rotate) {
    await client.query(choreSql.addRotation, [id, data.rotationUserIds]);
  }
}

async function openOccurrence(
  client: PoolClient,
  choreId: string,
  plan: IChorePlan | null,
) {
  if (!plan) return;
  await client.query(choreSql.createOccurrence, [
    choreId,
    plan.assigneeUserId,
    plan.dueDate,
  ]);
}

function choreParams(data: IChoreInput) {
  return [
    data.title,
    data.points,
    data.schedule,
    data.rrule,
    data.intervalDays,
    data.startsOn,
    data.assignment,
    data.assignment === ChoreAssignment.Fixed ? data.assigneeUserId : null,
  ];
}

export class PostgresChoreRepository implements IChoreRepository {
  list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IChore[], DomainError>> {
    return withActor<IChore[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<IChoreRow>(choreSql.list, [
          actor.householdId,
        ]);
        return [await hydrate(client, result.rows), null];
      },
      expectedHouseholdId,
    );
  }

  create(
    actorId: string,
    id: string,
    data: IChoreInput,
    planner: IChorePlanner,
    expectedHouseholdId?: string,
  ): Promise<Result<IChore, DomainError>> {
    return withActor<IChore>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const invalid = await validateMembers(client, actor.householdId, data);
        if (invalid) return [null, invalid];
        await client.query(choreSql.create, [
          id,
          actor.householdId,
          ...choreParams(data),
          actorId,
        ]);
        await saveDefinition(client, id, data);
        const day = await today(client, actor.householdId);
        await openOccurrence(client, id, planner.first(data, day));
        return [await readChore(client, id, actor.householdId), null];
      },
      expectedHouseholdId,
    );
  }

  update(
    actorId: string,
    id: string,
    data: IChoreInput,
    planner: IChorePlanner,
    expectedHouseholdId?: string,
  ): Promise<Result<IChore, DomainError>> {
    return withActor<IChore>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const before = await lockChore(client, id, actor.householdId);
        if (!before) return [null, new NotFoundError()];
        const invalid = await validateMembers(client, actor.householdId, data);
        if (invalid) return [null, invalid];
        await client.query(choreSql.update, [id, ...choreParams(data)]);
        await saveDefinition(client, id, data);
        const day = await today(client, actor.householdId);
        const plan = planner.replan(before, data, before.next, day);
        await client.query(choreSql.deleteOpen, [id]);
        await openOccurrence(client, id, plan);
        return [await readChore(client, id, actor.householdId), null];
      },
      expectedHouseholdId,
    );
  }

  archive(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query(choreSql.archive, [
          id,
          actor.householdId,
        ]);
        if (!result.rowCount) return [null, new NotFoundError()];
        await client.query(choreSql.deleteOpen, [id]);
        return [null, null];
      },
      expectedHouseholdId,
    );
  }

  due(
    actorId: string,
    expectedHouseholdId?: string,
    includeCompleted = false,
  ): Promise<Result<IDueChore[], DomainError>> {
    return withActor<IDueChore[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<IDueChoreRow>(choreSql.due, [
          actor.householdId,
          includeCompleted,
        ]);
        return [result.rows.map(dueChore), null];
      },
      expectedHouseholdId,
    );
  }

  resolve(
    actorId: string,
    occurrenceId: string,
    status: "done" | "skipped",
    planner: IChorePlanner,
    expectedHouseholdId?: string,
  ): Promise<Result<IChoreOccurrence, DomainError>> {
    return withActor<IChoreOccurrence>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const found = await client.query<IChoreOccurrenceRow>(
          choreSql.lockOccurrence,
          [occurrenceId, actor.householdId],
        );
        const row = found.rows[0];
        if (!row) return [null, new NotFoundError()];
        if (row.status !== ChoreOccurrenceStatus.Open) {
          return [null, new ChoreAlreadyResolvedError()];
        }
        const current = await readChore(
          client,
          row.chore_id,
          actor.householdId,
        );
        const resolved = await client.query<IChoreOccurrenceRow>(
          choreSql.resolve,
          [occurrenceId, status, actorId],
        );
        const day = await today(client, actor.householdId);
        await openOccurrence(
          client,
          row.chore_id,
          planner.next(current, choreOccurrence(row), day),
        );
        return [choreOccurrence(resolved.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  reopen(
    actorId: string,
    occurrenceId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IChoreOccurrence, DomainError>> {
    return withActor<IChoreOccurrence>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const found = await client.query<IChoreOccurrenceRow>(
          choreSql.lockOccurrence,
          [occurrenceId, actor.householdId],
        );
        const row = found.rows[0];
        if (!row) return [null, new NotFoundError()];
        const latest = await client.query<{ id: string }>(
          choreSql.latestResolved,
          [row.chore_id],
        );
        if (latest.rows[0]?.id !== occurrenceId) {
          return [null, new ChoreNotReopenableError()];
        }
        await client.query(choreSql.deleteOpen, [row.chore_id]);
        const reopened = await client.query<IChoreOccurrenceRow>(
          choreSql.reopen,
          [occurrenceId, actor.householdId],
        );
        return [choreOccurrence(reopened.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  history(
    actorId: string,
    choreId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IChoreOccurrence[], DomainError>> {
    return withActor<IChoreOccurrence[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const exists = await lockChore(client, choreId, actor.householdId);
        if (!exists) return [null, new NotFoundError()];
        const result = await client.query<IChoreOccurrenceRow>(
          choreSql.history,
          [choreId, actor.householdId, choreHistoryLimit],
        );
        return [result.rows.map(choreOccurrence), null];
      },
      expectedHouseholdId,
    );
  }
}
