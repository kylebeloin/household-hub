import { randomUUID } from "node:crypto";
import type {
  IGroceryItemInput,
  IGroceryItemUpdate,
  IGroceryListInput,
  IGroceryListQuery,
  IGroceryListUpdate,
} from "../../models/grocery";
import type { IGroceryRepository } from "../../repositories/grocery";

export class GroceryService {
  constructor(private readonly repository: IGroceryRepository) {}

  search(
    actorId: string,
    query: IGroceryListQuery,
    expectedHouseholdId?: string,
  ) {
    return this.repository.search(actorId, query, expectedHouseholdId);
  }

  tags(actorId: string, expectedHouseholdId?: string) {
    return this.repository.tags(actorId, expectedHouseholdId);
  }

  get(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.get(actorId, id, expectedHouseholdId);
  }

  createList(
    actorId: string,
    input: IGroceryListInput,
    expectedHouseholdId?: string,
  ) {
    return this.repository.createList(
      actorId,
      randomUUID(),
      input,
      expectedHouseholdId,
    );
  }

  updateList(
    actorId: string,
    id: string,
    input: IGroceryListUpdate,
    expectedHouseholdId?: string,
  ) {
    return this.repository.updateList(actorId, id, input, expectedHouseholdId);
  }

  deleteList(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.deleteList(actorId, id, expectedHouseholdId);
  }

  createItem(
    actorId: string,
    listId: string,
    input: IGroceryItemInput,
    expectedHouseholdId?: string,
  ) {
    return this.repository.createItem(
      actorId,
      listId,
      randomUUID(),
      input,
      expectedHouseholdId,
    );
  }

  updateItem(
    actorId: string,
    listId: string,
    id: string,
    input: IGroceryItemUpdate,
    expectedHouseholdId?: string,
  ) {
    return this.repository.updateItem(
      actorId,
      listId,
      id,
      input,
      expectedHouseholdId,
    );
  }

  deleteItem(
    actorId: string,
    listId: string,
    id: string,
    expectedHouseholdId?: string,
  ) {
    return this.repository.deleteItem(actorId, listId, id, expectedHouseholdId);
  }
}
