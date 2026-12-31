import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import type { ITodoItem } from "../../models";
import type { IHouseholdData } from "../../services/household";
import { TodoService } from "../../services/todo";
import { CurrentHouseholdContext } from "../household/CurrentHouseholdContext";
import { HouseholdContext } from "../household/HouseholdContext";
import type { HouseholdStore } from "../household/useHouseholdController";
import { useTodosController } from "./useTodosController";

afterEach(() => {
  jest.restoreAllMocks();
});

describe("useTodosController", () => {
  it("loads and refreshes the household's to-dos after writes", async () => {
    const household: IHouseholdData = {
      id: "h1",
      name: "Home",
      timezone: "UTC",
      ownerUserId: null,
      members: [],
    };
    const invalidate = () => {};
    const store = { invalidate } as HouseholdStore;
    const list = jest.spyOn(TodoService, "list").mockResolvedValue([]);
    const item: ITodoItem = {
      id: "t1",
      listId: "list",
      title: "Bins",
      assigneeUserId: null,
      createdBy: "u1",
      completedAt: null,
      completedBy: null,
      dueAt: null,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };
    const create = jest.spyOn(TodoService, "create").mockResolvedValue(item);
    const update = jest.spyOn(TodoService, "update").mockResolvedValue(item);
    const remove = jest.spyOn(TodoService, "remove").mockResolvedValue();
    const { result } = renderHook(() => useTodosController(), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(
          HouseholdContext,
          { value: store },
          createElement(
            CurrentHouseholdContext,
            { value: household },
            children,
          ),
        ),
    });

    await act(async () => {
      await result.current.promise;
    });
    expect(list).toHaveBeenCalledWith("h1", expect.any(AbortSignal));
    await act(() => result.current.create({ title: "Bins" }));
    await act(() => result.current.update("t1", { completed: true }));
    await act(() => result.current.remove("t1"));
    expect(create).toHaveBeenCalledWith("h1", { title: "Bins" });
    expect(update).toHaveBeenCalledWith("h1", "t1", { completed: true });
    expect(remove).toHaveBeenCalledWith("h1", "t1");
    expect(list).toHaveBeenCalledTimes(4);
  });
});
