import { randomUUID } from "node:crypto";
import { ForbiddenError, NotFoundError, type DomainError } from "../../errors";
import type {
  ITodoItem,
  ITodoList,
  ITodoListInput,
  ITodoItemInput,
  ITodoItemUpdate,
} from "../../models/todo";
import type { Result } from "../../utils/types";
import {
  Access,
  StaleHouseholdError,
  type IAccessPolicy,
  type IActor,
} from "../access";
import {
  DefaultTodoListError,
  DuplicateTodoListNameError,
  InvalidAssigneeError,
} from "./errors";
import type { ITodoRepository } from "./ITodoRepository";

const recentlyCompletedMs = 24 * 60 * 60 * 1000;

/** An in-memory repository with fresh actor membership and household-scoped lists. */
export class MockTodoRepository implements ITodoRepository {
  readonly users = new Map<string, IActor>();
  readonly lists = new Map<string, ITodoList>();
  readonly items = new Map<string, ITodoItem>();

  private defaultListFor(householdId: string): ITodoList {
    for (const list of this.lists.values()) {
      if (list.householdId === householdId && list.isDefault) return list;
    }
    const now = new Date().toISOString();
    const list: ITodoList = {
      id: randomUUID(),
      householdId,
      name: "General",
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    };
    this.lists.set(list.id, list);
    return list;
  }

  private async withActor<T>(
    actorId: string,
    policy: IAccessPolicy,
    action: (householdId: string) => Result<T, DomainError>,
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
    return action(actor.householdId);
  }

  private validateAssignee(
    actorId: string,
    assigneeUserId?: string | null,
  ): InvalidAssigneeError | null {
    if (!assigneeUserId) return null;
    return this.users.get(assigneeUserId)?.householdId ===
      this.users.get(actorId)?.householdId
      ? null
      : new InvalidAssigneeError();
  }

  list(actorId: string, expectedHouseholdId?: string) {
    const cutoff = Date.now() - recentlyCompletedMs;
    return this.withActor<ITodoItem[]>(
      actorId,
      Access.householdMember,
      (householdId) => [
        [...this.items.values()]
          .filter(
            (item) =>
              this.lists.get(item.listId)?.householdId === householdId &&
              (item.completedAt === null ||
                Date.parse(item.completedAt) > cutoff),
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

  listLists(actorId: string, expectedHouseholdId?: string) {
    return this.withActor<ITodoList[]>(
      actorId,
      Access.householdMember,
      (householdId) => {
        this.defaultListFor(householdId);
        const lists = [...this.lists.values()]
          .filter((list) => list.householdId === householdId)
          .sort(
            (a, b) =>
              Number(b.isDefault) - Number(a.isDefault) ||
              a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
          )
          .map((list) => ({ ...list }));
        return [lists, null];
      },
      expectedHouseholdId,
    );
  }

  private nameTaken(householdId: string, name: string, exceptId?: string) {
    this.defaultListFor(householdId);
    for (const list of this.lists.values()) {
      if (
        list.householdId === householdId &&
        list.id !== exceptId &&
        list.name.toLowerCase() === name.toLowerCase()
      )
        return true;
    }
    return false;
  }

  createList(
    actorId: string,
    id: string,
    data: ITodoListInput,
    expectedHouseholdId?: string,
  ) {
    return this.withActor<ITodoList>(
      actorId,
      Access.householdMember,
      (householdId) => {
        if (this.nameTaken(householdId, data.name))
          return [null, new DuplicateTodoListNameError()];
        const now = new Date().toISOString();
        const list: ITodoList = {
          id,
          householdId,
          name: data.name,
          isDefault: false,
          createdAt: now,
          updatedAt: now,
        };
        this.lists.set(id, list);
        return [{ ...list }, null];
      },
      expectedHouseholdId,
    );
  }

  renameList(
    actorId: string,
    id: string,
    data: ITodoListInput,
    expectedHouseholdId?: string,
  ) {
    return this.withActor<ITodoList>(
      actorId,
      Access.householdMember,
      (householdId) => {
        const list = this.lists.get(id);
        if (!list || list.householdId !== householdId)
          return [null, new NotFoundError()];
        if (list.isDefault) return [null, new DefaultTodoListError()];
        if (this.nameTaken(householdId, data.name, id))
          return [null, new DuplicateTodoListNameError()];
        list.name = data.name;
        list.updatedAt = new Date().toISOString();
        return [{ ...list }, null];
      },
      expectedHouseholdId,
    );
  }

  deleteList(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.withActor<null>(
      actorId,
      Access.householdMember,
      (householdId) => {
        const list = this.lists.get(id);
        if (!list || list.householdId !== householdId)
          return [null, new NotFoundError()];
        if (list.isDefault) return [null, new DefaultTodoListError()];
        const general = this.defaultListFor(householdId);
        const now = new Date().toISOString();
        for (const item of this.items.values()) {
          if (item.listId !== id) continue;
          item.listId = general.id;
          item.updatedAt = now;
        }
        this.lists.delete(id);
        return [null, null];
      },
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
      (householdId) => {
        if (
          data.listId !== undefined &&
          this.lists.get(data.listId)?.householdId !== householdId
        )
          return [null, new NotFoundError()];
        const invalid = this.validateAssignee(actorId, data.assigneeUserId);
        if (invalid) return [null, invalid];
        const now = new Date().toISOString();
        const item: ITodoItem = {
          id,
          listId: data.listId ?? this.defaultListFor(householdId).id,
          title: data.title,
          assigneeUserId: data.assigneeUserId ?? null,
          dueAt: data.dueAt ? new Date(data.dueAt).toISOString() : null,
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
      (householdId) => {
        const item = this.items.get(id);
        if (!item || this.lists.get(item.listId)?.householdId !== householdId)
          return [null, new NotFoundError()];
        if (
          data.listId !== undefined &&
          this.lists.get(data.listId)?.householdId !== householdId
        )
          return [null, new NotFoundError()];
        const invalid = this.validateAssignee(actorId, data.assigneeUserId);
        if (invalid) return [null, invalid];
        if (data.title !== undefined) item.title = data.title;
        if (data.listId !== undefined) item.listId = data.listId;
        if (data.assigneeUserId !== undefined)
          item.assigneeUserId = data.assigneeUserId;
        if (data.dueAt !== undefined)
          item.dueAt = data.dueAt ? new Date(data.dueAt).toISOString() : null;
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
      (householdId) => {
        const item = this.items.get(id);
        if (!item || this.lists.get(item.listId)?.householdId !== householdId)
          return [null, new NotFoundError()];
        this.items.delete(id);
        return [null, null];
      },
      expectedHouseholdId,
    );
  }
}
