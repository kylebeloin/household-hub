import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import {
  createElement,
  type Context,
  type ContextType,
  type ReactNode,
} from "react";
import { dueChoresWithCompletions } from "../../contexts/chore";
import { CurrentHouseholdContext } from "../../contexts/household";
import {
  TodosContext,
  TodosStoreContext,
} from "../../contexts/todo/TodosContext";
import { SignedInUserContext } from "../../contexts/user";
import {
  ChoreOccurrenceStatus,
  type IDueChore,
  type IHouseholdMember,
  type ITodoItem,
} from "../../models";
import type { IHouseholdData } from "../../services/household";
import { Temporal } from "../../utils/time";
import { useKioskTasksViewModel } from "./useKioskTasksViewModel";

type TodoStore = NonNullable<ContextType<typeof TodosStoreContext>>;
type ChoreStore = NonNullable<
  ContextType<typeof dueChoresWithCompletions.storeContext>
>;

const settings = {
  color: null,
  avatarUrl: null,
  timezone: null,
  hiddenCalendarIds: [],
};

const member = (id: string): IHouseholdMember => ({
  id,
  email: `${id}@household.test`,
  displayName: id.toUpperCase(),
  role: "member",
  settings,
});

const household: IHouseholdData = {
  id: "home",
  name: "Home",
  timezone: "UTC",
  ownerUserId: "alex",
  members: [member("alex"), member("sam")],
};

const dueChore = (
  id: string,
  assigneeUserId: string | null,
  dueDate: string,
  points: number,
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
  title: id,
  points,
});

const due = [
  dueChore("vacuum", "sam", "2026-12-06", 15),
  dueChore("dishes", "alex", "2026-12-08", 5),
  dueChore("bins", null, "2026-12-08", 10),
  {
    ...dueChore("finished", "sam", "2026-12-06", 5),
    status: ChoreOccurrenceStatus.Done,
    resolvedAt: "2026-12-08T09:00:00Z",
    resolvedBy: "sam",
  },
  {
    ...dueChore("skipped", null, "2026-12-08", 3),
    status: ChoreOccurrenceStatus.Skipped,
    resolvedAt: "2026-12-08T09:00:00Z",
    resolvedBy: "sam",
  },
];

const todo = (
  id: string,
  assigneeUserId: string | null,
  completedAt: string | null = null,
): ITodoItem => ({
  id,
  listId: "list-1",
  title: id,
  assigneeUserId,
  createdBy: "alex",
  completedAt,
  completedBy: completedAt ? "alex" : null,
  dueAt: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

const todoItems = [
  todo("milk", "sam"),
  todo("call", "alex"),
  todo("bread", null),
  todo("done", "sam", "2026-12-08T09:00:00Z"),
];

function provide<T>(context: Context<T | null>, value: Partial<T>) {
  return (children: ReactNode) =>
    createElement(context.Provider, { value: value as T }, children);
}

const complete = jest.fn(async (id: string) => {
  void id;
});
const reopen = jest.fn(async (id: string) => {
  void id;
});
const choreStore: Partial<ChoreStore> = {
  isRefreshing: false,
  complete,
  reopen,
};
const update = jest.fn(
  async (id: string, input: Parameters<TodoStore["update"]>[1]) => {
    void id;
    void input;
  },
);
const todoStore: Partial<TodoStore> = { update, isRefreshing: false };

function wrapper(todos: ITodoItem[] = todoItems) {
  const layers = [
    provide(SignedInUserContext, {
      ...member("alex"),
      householdId: "home",
      createdAt: "2026-01-01T00:00:00Z",
    }),
    provide(CurrentHouseholdContext, household),
    provide(dueChoresWithCompletions.valueContext, { value: due }),
    provide(dueChoresWithCompletions.storeContext, choreStore),
    provide(TodosContext, { value: todos }),
    provide(TodosStoreContext, todoStore),
  ];
  return ({ children }: { children: ReactNode }) =>
    layers.reduceRight<ReactNode>((inner, layer) => layer(inner), children);
}

beforeEach(() => {
  jest
    .spyOn(Temporal.Now, "plainDateISO")
    .mockReturnValue(Temporal.PlainDate.from("2026-12-08"));
  complete.mockClear();
  reopen.mockClear();
  update.mockClear();
});

describe("useKioskTasksViewModel", () => {
  it("keeps completed tasks at the bottom with only meaningful metadata", () => {
    const { result } = renderHook(() => useKioskTasksViewModel(null), {
      wrapper: wrapper(),
    });

    expect(result.current.items.map((item) => item.key)).toEqual([
      "chore-vacuum",
      "chore-dishes",
      "chore-bins",
      "todo-milk",
      "todo-call",
      "todo-bread",
      "chore-finished",
      "todo-done",
    ]);
    expect(result.current.items[0].metadata).toContain("15 pts · Overdue");
    expect(result.current.items[0].metadata).toContain("SAM");
    expect(result.current.items[1].metadata).toBe("5 pts · ALEX");
    expect(result.current.items[3].metadata).toBe("SAM");
    expect(result.current.items[6].metadata).toBe("5 pts · SAM");
    expect(result.current.items.map((item) => item.isChecked)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(result.current.openCount).toBe(6);
    expect(result.current.overdueCount).toBe(1);
  });

  it("lists to-dos by deadline and counts the overdue ones", () => {
    const todos = [
      todo("someday", "alex"),
      { ...todo("later", "alex"), dueAt: "2999-01-01T12:00:00Z" },
      { ...todo("late", "alex"), dueAt: "2020-01-01T12:00:00Z" },
    ];
    const { result } = renderHook(() => useKioskTasksViewModel("alex"), {
      wrapper: wrapper(todos),
    });

    const rows = result.current.items.filter((item) =>
      item.key.startsWith("todo-"),
    );
    expect(rows.map((item) => item.key)).toEqual([
      "todo-late",
      "todo-later",
      "todo-someday",
    ]);
    expect(rows[0]).toMatchObject({ isOverdue: true });
    expect(rows[0].metadata).toMatch(/^Overdue · .+ · ALEX$/);
    expect(rows[2].metadata).toBe("ALEX");
    expect(result.current.overdueCount).toBe(1);
  });

  it("applies the selected person to both task types and keeps unassigned tasks", () => {
    const { result } = renderHook(() => useKioskTasksViewModel("sam"), {
      wrapper: wrapper(),
    });

    expect(result.current.items.map((item) => item.key)).toEqual([
      "chore-vacuum",
      "chore-bins",
      "todo-milk",
      "todo-bread",
      "chore-finished",
      "todo-done",
    ]);
  });

  it("filters completed tasks by person too", () => {
    const { result } = renderHook(() => useKioskTasksViewModel("alex"), {
      wrapper: wrapper(),
    });

    expect(result.current.items.map((item) => item.key)).toEqual([
      "chore-dishes",
      "chore-bins",
      "todo-call",
      "todo-bread",
    ]);
    expect(result.current.openCount).toBe(4);
  });

  it("uses the existing completion and undo commands for both task types", async () => {
    const { result } = renderHook(() => useKioskTasksViewModel(null), {
      wrapper: wrapper(),
    });

    await result.current.items[0].check();
    await result.current.items[0].uncheck();
    await result.current.items[3].check();
    await result.current.items[3].uncheck();

    expect(complete).toHaveBeenCalledWith("vacuum");
    expect(reopen).toHaveBeenCalledWith("vacuum");
    expect(update).toHaveBeenNthCalledWith(1, "milk", { completed: true });
    expect(update).toHaveBeenNthCalledWith(2, "milk", { completed: false });
  });
});
