import { randomUUID } from "node:crypto";
import {
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
  type DomainError,
} from "../../errors";
import type { ITodoItem, ITodoItemUpdate } from "../../models/todo";
import type { Result } from "../../utils/types";
import {
  Access,
  StaleHouseholdError,
  type IAccessPolicy,
  type IActor,
} from "../access";
import type {
  ITodoFilters,
  ITodoItemInput,
  ITodoRepository,
} from "./ITodoRepository";

/** An in-memory repository with fresh actor membership and household-scoped lists. */
export class MockTodoRepository implements ITodoRepository {
  readonly users = new Map<string, IActor>();
  readonly lists = new Map<string, string>();
  readonly items = new Map<string, ITodoItem>();

  addHousehold(householdId: string): string {
    const id = randomUUID();
    this.lists.set(householdId, id);
    return id;
  }

  private async withActor<T>(
    actorId: string,
    policy: IAccessPolicy,
    action: (listId: string) => Result<T, DomainError>,
    expectedHouseholdId?: string,
  ): Promise<Result<T, DomainError>> {
    const actor = this.users.get(actorId);
    if (!actor) return [null, new ForbiddenError()];
    if (
      expectedHouseholdId !== undefined &&
      expectedHouseholdId.toLowerCase() !== actor.householdId
    ) {
      return [null, new StaleHouseholdError()];
    }
    if (policy.inHousehold && !actor.householdId)
      return [null, new NotFoundError()];
    if (!actor.householdId) return [null, new NotFoundError()];
    const listId = this.lists.get(actor.householdId);
    return listId ? action(listId) : [null, new NotFoundError()];
  }

  private validateAssignee(
    actorId: string,
    assigneeUserId?: string | null,
  ): UnprocessableError | null {
    if (!assigneeUserId) return null;
    return this.users.get(assigneeUserId)?.householdId ===
      this.users.get(actorId)?.householdId
      ? null
      : new UnprocessableError("Assignee must belong to this household");
  }

  list(actorId: string, filters: ITodoFilters, expectedHouseholdId?: string) {
    return this.withActor<ITodoItem[]>(
      actorId,
      Access.householdMember,
      (listId) => [
        [...this.items.values()]
          .filter(
            (item) =>
              item.listId === listId &&
              (item.completedAt !== null) === (filters.status === "done") &&
              (filters.assignee === undefined ||
                (filters.assignee === "me"
                  ? item.assigneeUserId === actorId
                  : item.assigneeUserId === null)),
          )
          .sort(
            (a, b) =>
              a.createdAt.localeCompare(b.createdAt) ||
              a.id.localeCompare(b.id),
          )
          .map((item) => ({ ...item })),
        null,
      ],
      expectedHouseholdId,
    );
  }

  create(
    actorId: string,
    id: string,
    data: ITodoItemInput,
    expectedHouseholdId?: string,
  ) {
    return this.withActor<ITodoItem>(
      actorId,
      Access.householdMember,
      (listId) => {
        const invalid = this.validateAssignee(actorId, data.assigneeUserId);
        if (invalid) return [null, invalid];
        const now = new Date().toISOString();
        const item: ITodoItem = {
          id,
          listId,
          title: data.title,
          assigneeUserId: data.assigneeUserId ?? null,
          createdBy: actorId,
          completedAt: null,
          completedBy: null,
          createdAt: now,
          updatedAt: now,
        };
        this.items.set(id, item);
        return [{ ...item }, null];
      },
      expectedHouseholdId,
    );
  }

  update(
    actorId: string,
    id: string,
    data: ITodoItemUpdate,
    expectedHouseholdId?: string,
  ) {
    return this.withActor<ITodoItem>(
      actorId,
      Access.householdMember,
      (listId) => {
        const item = this.items.get(id);
        if (!item || item.listId !== listId) return [null, new NotFoundError()];
        const invalid = this.validateAssignee(actorId, data.assigneeUserId);
        if (invalid) return [null, invalid];
        if (data.title !== undefined) item.title = data.title;
        if (data.assigneeUserId !== undefined)
          item.assigneeUserId = data.assigneeUserId;
        if (data.completed !== undefined) {
          item.completedAt = data.completed
            ? (item.completedAt ?? new Date().toISOString())
            : null;
          item.completedBy = data.completed
            ? (item.completedBy ?? actorId)
            : null;
        }
        item.updatedAt = new Date().toISOString();
        return [{ ...item }, null];
      },
      expectedHouseholdId,
    );
  }

  delete(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.withActor<null>(
      actorId,
      Access.householdMember,
      (listId) => {
        if (this.items.get(id)?.listId !== listId)
          return [null, new NotFoundError()];
        this.items.delete(id);
        return [null, null];
      },
      expectedHouseholdId,
    );
  }
}
