import { randomUUID } from "node:crypto";
import type {
  ITodoItemInput,
  ITodoItemUpdate,
  ITodoListInput,
} from "../../models/todo";
import type { ITodoRepository } from "../../repositories/todo";

export class TodoService {
  constructor(private readonly repository: ITodoRepository) {}

  list(actorId: string, expectedHouseholdId?: string) {
    return this.repository.list(actorId, expectedHouseholdId);
  }

  listLists(actorId: string, expectedHouseholdId?: string) {
    return this.repository.listLists(actorId, expectedHouseholdId);
  }

  createList(
    actorId: string,
    input: ITodoListInput,
    expectedHouseholdId?: string,
  ) {
    return this.repository.createList(
      actorId,
      randomUUID(),
      input,
      expectedHouseholdId,
    );
  }

  renameList(
    actorId: string,
    id: string,
    input: ITodoListInput,
    expectedHouseholdId?: string,
  ) {
    return this.repository.renameList(actorId, id, input, expectedHouseholdId);
  }

  deleteList(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.deleteList(actorId, id, expectedHouseholdId);
  }

  create(actorId: string, input: ITodoItemInput, expectedHouseholdId?: string) {
    return this.repository.create(
      actorId,
      randomUUID(),
      input,
      expectedHouseholdId,
    );
  }

  update(
    actorId: string,
    id: string,
    input: ITodoItemUpdate,
    expectedHouseholdId?: string,
  ) {
    return this.repository.update(actorId, id, input, expectedHouseholdId);
  }

  delete(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.delete(actorId, id, expectedHouseholdId);
  }
}
