import type { DomainError } from "../../errors";
import type {
  ITodoItem,
  ITodoItemInput,
  ITodoItemUpdate,
} from "../../models/todo";
import type { Result } from "../../utils/types";

export interface ITodoRepository {
  /** Open items and those completed recently, oldest first. */
  list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem[], DomainError>>;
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
