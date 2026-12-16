import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import {
  createElement,
  type Context,
  type ContextType,
  type ReactNode,
} from "react";
import { CurrentHouseholdContext } from "../../contexts/household";
import {
  TodosContext,
  TodosStoreContext,
} from "../../contexts/todo/TodosContext";
import { SignedInUserContext } from "../../contexts/user";
import type { IHouseholdMember, ITodoItem, IUser } from "../../models";
import type { IHouseholdData } from "../../services/household";
import { TodoStatus } from "./TodoStatus";
import { TodoTab } from "./TodoTab";
import { useTodoViewModel } from "./useTodoViewModel";

type TodoStore = NonNullable<ContextType<typeof TodosStoreContext>>;

const settings = {
  color: null,
  avatarUrl: null,
  timezone: null,
  hiddenCalendarIds: [],
};

const member = (id: string): IHouseholdMember => ({
  id,
  email: `${id}@household.test`,
  displayName: id,
  role: "member",
  settings,
});

const user: IUser = {
  id: "alex",
  householdId: "home",
  email: "alex@household.test",
  displayName: "alex",
  role: "member",
  createdAt: "2026-01-01T00:00:00Z",
  settings,
};

const household: IHouseholdData = {
  id: "home",
  name: "Home",
  timezone: "UTC",
  ownerUserId: "alex",
  members: [member("alex"), member("sam")],
};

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
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

const done = "2026-12-08T09:00:00Z";

const items = [
  todo("mine", "alex"),
  todo("sams", "sam"),
  todo("anyone", null),
  todo("former", "gone"),
  todo("mine-done", "alex", done),
  todo("sams-done", "sam", done),
];

function provide<T>(context: Context<T | null>, value: Partial<T>) {
  return (children: ReactNode) =>
    createElement(context.Provider, { value: value as T }, children);
}

function wrapperOf(store: Partial<TodoStore> = {}) {
  const layers = [
    provide(SignedInUserContext, user),
    provide(CurrentHouseholdContext, household),
    provide(TodosContext, { value: items }),
    provide(TodosStoreContext, store),
  ];
  return ({ children }: { children: ReactNode }) =>
    layers.reduceRight<ReactNode>((inner, layer) => layer(inner), children);
}

const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe("useTodoViewModel", () => {
  it("starts on my open to-dos, assigning new ones to me", () => {
    const { result } = renderHook(() => useTodoViewModel(), {
      wrapper: wrapperOf(),
    });

    expect(result.current.tab).toBe(TodoTab.Mine);
    expect(result.current.status).toBe(TodoStatus.Open);
    expect(ids(result.current.items)).toEqual(["mine"]);
    expect(result.current.defaultAssigneeId).toBe("alex");
    expect(result.current.emptyMessage).toBe("You have no open to-dos.");
    expect(result.current.members).toBe(household.members);
  });

  it("shows everyone's open to-dos unassigned by default", () => {
    const { result } = renderHook(() => useTodoViewModel(), {
      wrapper: wrapperOf(),
    });

    act(() => result.current.setTab(TodoTab.Everyone));

    expect(ids(result.current.items)).toEqual([
      "mine",
      "sams",
      "anyone",
      "former",
    ]);
    expect(result.current.defaultAssigneeId).toBeNull();
    expect(result.current.emptyMessage).toBe(
      "Your household has no open to-dos.",
    );
  });

  it("shows completed to-dos for me or everyone", () => {
    const { result } = renderHook(() => useTodoViewModel(), {
      wrapper: wrapperOf(),
    });

    act(() => result.current.setStatus(TodoStatus.Done));
    expect(ids(result.current.items)).toEqual(["mine-done"]);
    expect(result.current.emptyMessage).toBe(
      "Nothing completed in the last day.",
    );

    act(() => result.current.setTab(TodoTab.Everyone));
    expect(ids(result.current.items)).toEqual(["mine-done", "sams-done"]);
  });

  it("adds through the store", async () => {
    const create = jest.fn<TodoStore["create"]>();
    const { result } = renderHook(() => useTodoViewModel(), {
      wrapper: wrapperOf({ create }),
    });

    await result.current.add({ title: "Bins", assigneeUserId: "alex" });

    expect(create).toHaveBeenCalledWith({
      title: "Bins",
      assigneeUserId: "alex",
    });
  });
});
