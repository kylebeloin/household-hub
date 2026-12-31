import { describe, expect, it } from "@jest/globals";
import { renderHook } from "@testing-library/react";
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
import { useHouseholdTodosViewModel } from "./useHouseholdTodosViewModel";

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
  dueAt: null,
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

describe("useHouseholdTodosViewModel", () => {
  it("lists every open to-do with its assignee", () => {
    const { result } = renderHook(() => useHouseholdTodosViewModel(), {
      wrapper: wrapperOf(),
    });

    expect(
      result.current.items.map(({ item, assignee }) => [
        item.id,
        assignee?.id ?? null,
      ]),
    ).toEqual([
      ["mine", "alex"],
      ["sams", "sam"],
      ["anyone", null],
      ["former", null],
    ]);
  });

  it("narrows to one member's to-dos and unassigned ones", () => {
    const { result } = renderHook(() => useHouseholdTodosViewModel("sam"), {
      wrapper: wrapperOf(),
    });

    expect(result.current.items.map(({ item }) => item.id)).toEqual([
      "sams",
      "anyone",
    ]);
  });
});
