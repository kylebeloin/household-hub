import type { PoolClient } from "pg";
import { NotFoundError, type DomainError } from "../../errors";
import {
  GroceryListStatus,
  type IGroceryItem,
  type IGroceryItemInput,
  type IGroceryItemUpdate,
  type IGroceryList,
  type IGroceryListDetail,
  type IGroceryListInput,
  type IGroceryListQuery,
  type IGroceryListUpdate,
} from "../../models/grocery";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import { GroceryListCompletedError, InvalidCopySourceError } from "./errors";
import type { IGroceryRepository } from "./IGroceryRepository";
import type { IGroceryItemRow, IGroceryListRow } from "./IGroceryRow";
import {
  groceryItem,
  groceryList,
  groceryListSearchLimit,
  grocerySql,
} from "./grocerySql";

async function readList(
  client: PoolClient,
  id: string,
): Promise<IGroceryListDetail> {
  const list = await client.query<IGroceryListRow>(grocerySql.list, [id]);
  const items = await client.query<IGroceryItemRow>(grocerySql.items, [id]);
  return { ...groceryList(list.rows[0]), items: items.rows.map(groceryItem) };
}

/** Locks the household's list; with `open`, a completed list is an error. */
async function lockList(
  client: PoolClient,
  id: string,
  householdId: string | null,
  open: boolean,
): Promise<DomainError | null> {
  const result = await client.query<{ completed_at: Date | null }>(
    grocerySql.lockList,
    [id, householdId],
  );
  if (!result.rows[0]) return new NotFoundError();
  if (open && result.rows[0].completed_at) {
    return new GroceryListCompletedError();
  }
  return null;
}

export class PostgresGroceryRepository implements IGroceryRepository {
  search(
    actorId: string,
    query: IGroceryListQuery,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryList[], DomainError>> {
    return withActor<IGroceryList[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<IGroceryListRow>(grocerySql.search, [
          actor.householdId,
          query.status === GroceryListStatus.Completed,
          query.q ?? null,
          query.tag ?? null,
          groceryListSearchLimit,
        ]);
        return [result.rows.map(groceryList), null];
      },
      expectedHouseholdId,
    );
  }

  tags(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<string[], DomainError>> {
    return withActor<string[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<{ tag: string }>(grocerySql.tags, [
          actor.householdId,
        ]);
        return [result.rows.map((row) => row.tag), null];
      },
      expectedHouseholdId,
    );
  }

  get(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryListDetail, DomainError>> {
    return withActor<IGroceryListDetail>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const denied = await lockList(client, id, actor.householdId, false);
        if (denied) return [null, denied];
        return [await readList(client, id), null];
      },
      expectedHouseholdId,
    );
  }

  createList(
    actorId: string,
    id: string,
    data: IGroceryListInput,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryListDetail, DomainError>> {
    return withActor<IGroceryListDetail>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        if (data.copyFromId) {
          const source = await client.query(grocerySql.copySource, [
            data.copyFromId,
            actor.householdId,
          ]);
          if (!source.rowCount) return [null, new InvalidCopySourceError()];
        }
        await client.query(grocerySql.createList, [
          id,
          actor.householdId,
          data.name,
          data.tag ?? null,
          actorId,
        ]);
        if (data.copyFromId) {
          await client.query(grocerySql.copyItems, [
            id,
            actorId,
            data.copyFromId,
          ]);
        }
        return [await readList(client, id), null];
      },
      expectedHouseholdId,
    );
  }

  updateList(
    actorId: string,
    id: string,
    data: IGroceryListUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryListDetail, DomainError>> {
    return withActor<IGroceryListDetail>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const denied = await lockList(client, id, actor.householdId, false);
        if (denied) return [null, denied];
        await client.query(grocerySql.updateList, [
          id,
          data.name ?? null,
          data.tag !== undefined,
          data.tag ?? null,
          data.completed ?? null,
          actorId,
        ]);
        return [await readList(client, id), null];
      },
      expectedHouseholdId,
    );
  }

  deleteList(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query(grocerySql.deleteList, [
          id,
          actor.householdId,
        ]);
        return result.rowCount ? [null, null] : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }

  createItem(
    actorId: string,
    listId: string,
    id: string,
    data: IGroceryItemInput,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryItem, DomainError>> {
    return withActor<IGroceryItem>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const denied = await lockList(client, listId, actor.householdId, true);
        if (denied) return [null, denied];
        const result = await client.query<IGroceryItemRow>(
          grocerySql.createItem,
          [
            id,
            listId,
            data.name,
            data.quantity ?? null,
            data.category ?? null,
            actorId,
          ],
        );
        return [groceryItem(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  updateItem(
    actorId: string,
    listId: string,
    id: string,
    data: IGroceryItemUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<IGroceryItem, DomainError>> {
    return withActor<IGroceryItem>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const denied = await lockList(client, listId, actor.householdId, true);
        if (denied) return [null, denied];
        const existing = await client.query(grocerySql.lockItem, [id, listId]);
        if (!existing.rowCount) return [null, new NotFoundError()];
        const result = await client.query<IGroceryItemRow>(
          grocerySql.updateItem,
          [
            id,
            data.name ?? null,
            data.quantity !== undefined,
            data.quantity ?? null,
            data.category !== undefined,
            data.category ?? null,
            data.checked ?? null,
            actorId,
          ],
        );
        return [groceryItem(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  deleteItem(
    actorId: string,
    listId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const denied = await lockList(client, listId, actor.householdId, true);
        if (denied) return [null, denied];
        const result = await client.query(grocerySql.deleteItem, [id, listId]);
        return result.rowCount ? [null, null] : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }
}
