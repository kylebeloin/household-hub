import type { DomainError } from "../../errors";
import type { ITodoItem, ITodoItemUpdate } from "../../models/todo";
import type { Result } from "../../utils/types";

export interface ITodoFilters {
  assignee?: "me" | "unassigned";
  status?: "open" | "done";
}

export interface ITodoItemInput {
  title: string;
  assigneeUserId?: string | null;
}

export interface ITodoRepository {
  list(
    actorId: string,
    filters: ITodoFilters,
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
