import type { DomainError } from "../../errors";
import type {
  ITodoItem,
  ITodoItemInput,
  ITodoItemUpdate,
  ITodoList,
  ITodoListInput,
} from "../../models/todo";
import type { Result } from "../../utils/types";

export interface ITodoRepository {
  /** Open items and those completed recently, oldest first. */
  list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem[], DomainError>>;
  /** Lists all todo lists for the household. */
  listLists(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoList[], DomainError>>;
  createList(
    actorId: string,
    id: string,
    data: ITodoListInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoList, DomainError>>;
  renameList(
    actorId: string,
    id: string,
    data: ITodoListInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoList, DomainError>>;
  deleteList(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  create(
    actorId: string,
    id: string,
    data: ITodoItemInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem, DomainError>>;
  update(
    actorId: string,
    id: string,
    data: ITodoItemUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem, DomainError>>;
  delete(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
}
