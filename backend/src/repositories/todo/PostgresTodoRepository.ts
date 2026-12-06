import type { PoolClient } from "pg";
import {
  NotFoundError,
  UnprocessableError,
  type DomainError,
} from "../../errors";
import type { ITodoItem, ITodoItemUpdate } from "../../models/todo";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import type {
  ITodoFilters,
  ITodoItemInput,
  ITodoRepository,
} from "./ITodoRepository";
import { todoSql, todoItem, type ITodoRow } from "./todoSql";

async function validateAssignee(
  client: PoolClient,
  householdId: string | null,
  assigneeUserId: string | null | undefined,
): Promise<UnprocessableError | null> {
  if (!assigneeUserId) return null;
  const result = await client.query(todoSql.assignee, [
    assigneeUserId,
    householdId,
  ]);
  return result.rowCount
    ? null
    : new UnprocessableError("Assignee must belong to this household");
}

export class PostgresTodoRepository implements ITodoRepository {
  async list(
    actorId: string,
    filters: ITodoFilters,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem[], DomainError>> {
    return withActor<ITodoItem[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<ITodoRow>(todoSql.list, [
          actor.householdId,
          filters.status === "done",
          filters.assignee ?? null,
          actorId,
        ]);
        return [result.rows.map(todoItem), null];
      },
      expectedHouseholdId,
    );
  }

  async create(
    actorId: string,
    id: string,
    data: ITodoItemInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem, DomainError>> {
    return withActor<ITodoItem>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const list = await client.query<{ id: string }>(todoSql.listId, [
          actor.householdId,
        ]);
        if (!list.rows[0]) return [null, new NotFoundError()];
        const invalid = await validateAssignee(
          client,
          actor.householdId,
          data.assigneeUserId,
        );
        if (invalid) return [null, invalid];
        const result = await client.query<ITodoRow>(todoSql.create, [
          id,
          list.rows[0].id,
          data.title,
          data.assigneeUserId ?? null,
          actorId,
        ]);
        return [todoItem(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  async update(
    actorId: string,
    id: string,
    data: ITodoItemUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem, DomainError>> {
    return withActor<ITodoItem>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const existing = await client.query(todoSql.lockItem, [
          id,
          actor.householdId,
        ]);
        if (!existing.rowCount) return [null, new NotFoundError()];
        const invalid = await validateAssignee(
          client,
          actor.householdId,
          data.assigneeUserId,
        );
        if (invalid) return [null, invalid];
        const result = await client.query<ITodoRow>(todoSql.update, [
          id,
          data.title ?? null,
          data.assigneeUserId !== undefined,
          data.assigneeUserId ?? null,
          data.completed ?? null,
          actorId,
        ]);
        return [todoItem(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  async delete(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query(todoSql.delete, [
          id,
          actor.householdId,
        ]);
        return result.rowCount ? [null, null] : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }
}
