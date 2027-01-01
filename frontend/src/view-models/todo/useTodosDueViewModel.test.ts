import { describe, expect, it } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import {
  createElement,
  type Context,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import { CurrentHouseholdContext } from "../../contexts/household";
import { TodosContext } from "../../contexts/todo/TodosContext";
import { SignedInUserContext } from "../../contexts/user";
import type { ITodoItem, IUser } from "../../models";
import { useTodosDueViewModel } from "./useTodosDueViewModel";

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
    timezone: "America/New_York",
    hiddenCalendarIds: [],
  },
};

const todo = (
  id: string,
  dueAt: string | null,
  assigneeUserId: string | null = "alex",
  completedAt: string | null = null,
): ITodoItem => ({
  id,
  listId: "list-1",
  title: id,
  assigneeUserId,
  createdBy: "alex",
  completedAt,
  completedBy: completedAt ? "alex" : null,
  dueAt,
  createdAt: "2026-05-01T00:00:00Z",
  updatedAt: "2026-05-01T00:00:00Z",
});

function dueOn(date: string, todos: ITodoItem[]) {
  function provide<T>(context: Context<T | null>, value: T) {
    return (children: ReactNode) =>
      createElement(context.Provider, { value }, children);
  }
  const layers = [
    provide(SignedInUserContext, user),
    provide(CurrentHouseholdContext, {
      id: "home",
      name: "Home",
      timezone: "UTC",
      ownerUserId: "alex",
      members: [],
    }),
    provide(TodosContext, { value: todos }),
  ];
  const wrapper = ({ children }: PropsWithChildren) =>
    layers.reduceRight<ReactNode>((inner, layer) => layer(inner), children);
  return renderHook(() => useTodosDueViewModel(date), { wrapper }).result
    .current;
}

describe("useTodosDueViewModel", () => {
  it("counts the viewer's open to-dos due that day in their zone", () => {
    const todos = [
      todo("evening", "2026-05-15T02:00:00Z"),
      todo("noon", "2026-05-14T16:00:00Z"),
      todo("next day", "2026-05-15T16:00:00Z"),
      todo("done", "2026-05-14T16:00:00Z", "alex", "2026-05-14T12:00:00Z"),
      todo("theirs", "2026-05-14T16:00:00Z", "sam"),
      todo("unassigned", "2026-05-14T16:00:00Z", null),
      todo("undated", null),
    ];

    expect(dueOn("2026-05-14", todos)).toEqual({ count: 2, noun: "to-dos" });
    expect(dueOn("2026-05-15", todos)).toEqual({ count: 1, noun: "to-do" });
  });

  it("has nothing to show when none are due", () => {
    expect(dueOn("2026-05-14", [todo("undated", null)]).count).toBe(0);
  });
});
