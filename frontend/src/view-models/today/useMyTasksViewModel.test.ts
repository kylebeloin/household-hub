import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import {
  createElement,
  type Context,
  type ContextType,
  type ReactNode,
} from "react";
import type { DueChoresStore } from "../../contexts/chore";
import {
  DueChoresContext,
  DueChoresStoreContext,
} from "../../contexts/chore/ChoreContext";
import { todos } from "../../contexts/todo";
import { SignedInUserContext } from "../../contexts/user";
import {
  ChoreOccurrenceStatus,
  type IDueChore,
  type ITodoItem,
  type IUser,
} from "../../models";
import { useMyTasksViewModel } from "./useMyTasksViewModel";

type TodoStore = NonNullable<ContextType<typeof todos.storeContext>>;

const user: IUser = {
  id: "alex",
  householdId: "home",
  email: "alex@household.test",
  displayName: "Alex",
  role: "member",
  createdAt: "2026-01-01T00:00:00Z",
  settings: {
    color: null,
    avatarUrl: null,
    timezone: null,
    hiddenCalendarIds: [],
  },
};

const chore = (
  id: string,
  assigneeUserId: string | null,
  dueDate: string,
): IDueChore => ({
  id,
  choreId: `chore-${id}`,
  assigneeUserId,
  dueDate,
  status: ChoreOccurrenceStatus.Open,
  resolvedAt: null,
  resolvedBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  title: `Chore ${id}`,
  points: 1,
});

const todo = (
  id: string,
  assigneeUserId: string | null,
  completedAt: string | null = null,
): ITodoItem => ({
  id,
  listId: "list-1",
  title: `Todo ${id}`,
  assigneeUserId,
  createdBy: "alex",
  completedAt,
  completedBy: completedAt ? "alex" : null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

function provide<T>(context: Context<T | null>, value: Partial<T>) {
  return (children: ReactNode) =>
    createElement(context.Provider, { value: value as T }, children);
}

function render(
  due: IDueChore[],
  items: ITodoItem[],
  choreStore: Partial<DueChoresStore> = {},
  todoStore: Partial<TodoStore> = {},
) {
  const layers = [
    provide(SignedInUserContext, user),
    provide(DueChoresContext, { value: due }),
    provide(DueChoresStoreContext, choreStore),
    provide(todos.valueContext, { value: items }),
    provide(todos.storeContext, todoStore),
  ];
  const wrapper = ({ children }: { children: ReactNode }) =>
    layers.reduceRight<ReactNode>((inner, layer) => layer(inner), children);
  return renderHook(() => useMyTasksViewModel(), { wrapper });
}

describe("useMyTasksViewModel", () => {
  it("lists my and anyone's chores oldest first, then my open to-dos", () => {
    const { result } = render(
      [
        chore("today", "alex", "2026-12-08"),
        chore("sams", "sam", "2026-12-01"),
        chore("oldest", null, "2026-12-02"),
        chore("middle", "alex", "2026-12-05"),
      ],
      [
        todo("mine", "alex"),
        todo("done", "alex", "2026-12-08T09:00:00Z"),
        todo("anyone", null),
        todo("sams", "sam"),
      ],
    );

    expect(
      result.current.items.map(({ key, title }) => ({ key, title })),
    ).toEqual([
      { key: "chore-oldest", title: "Chore oldest" },
      { key: "chore-middle", title: "Chore middle" },
      { key: "chore-today", title: "Chore today" },
      { key: "todo-mine", title: "Todo mine" },
      { key: "todo-anyone", title: "Todo anyone" },
    ]);
  });

  it("completes and reopens a chore", async () => {
    const complete = jest.fn<DueChoresStore["complete"]>(async () => {});
    const reopen = jest.fn<DueChoresStore["reopen"]>(async () => {});
    const { result } = render([chore("c1", "alex", "2026-12-08")], [], {
      complete,
      reopen,
    });
    const [item] = result.current.items;

    await item.check();
    await item.uncheck();

    expect(complete).toHaveBeenCalledWith("c1");
    expect(reopen).toHaveBeenCalledWith("c1");
  });

  it("completes and reopens a to-do", async () => {
    const update = jest.fn<TodoStore["update"]>(async () => {});
    const { result } = render([], [todo("t1", "alex")], {}, { update });
    const [item] = result.current.items;

    await item.check();
    await item.uncheck();

    expect(update).toHaveBeenNthCalledWith(1, "t1", { completed: true });
    expect(update).toHaveBeenNthCalledWith(2, "t1", { completed: false });
  });
});
