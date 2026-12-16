import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import { TodoService } from "../../services/todo";
import { CurrentHouseholdContext } from "../household/CurrentHouseholdContext";
import { HouseholdContext } from "../household/HouseholdContext";
import type { HouseholdStore } from "../household/useHouseholdController";
import { TodosProvider } from "./TodosProvider";
import { useTodoListsController } from "./useTodoListsController";

function scope(invalidate: () => void) {
  const household: IHouseholdData = {
    id: "h1",
    name: "Home",
    timezone: "UTC",
    ownerUserId: null,
    members: [],
  };
  const store = { invalidate } as HouseholdStore;
  return ({ children }: { children: ReactNode }) =>
    createElement(
      HouseholdContext,
      { value: store },
      createElement(
        CurrentHouseholdContext,
        { value: household },
        createElement(TodosProvider, null, children),
      ),
    );
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("useTodoListsController", () => {
  it("refreshes both mounted resources only after deletion succeeds", async () => {
    const items = jest.spyOn(TodoService, "list").mockResolvedValue([]);
    const lists = jest.spyOn(TodoService, "listLists").mockResolvedValue([]);
    let finish!: () => void;
    const remove = jest
      .spyOn(TodoService, "removeList")
      .mockImplementation(
        () => new Promise<void>((resolve) => (finish = resolve)),
      );
    const invalidate = jest.fn();
    const { result } = renderHook(() => useTodoListsController(), {
      wrapper: scope(invalidate),
    });
    await act(async () => {
      await result.current.promise;
    });

    let deletion!: Promise<void>;
    act(() => {
      deletion = result.current.remove("list");
    });
    expect(remove).toHaveBeenCalledWith("h1", "list");
    expect(lists).toHaveBeenCalledTimes(1);
    expect(items).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish();
      await deletion;
    });
    expect(lists).toHaveBeenCalledTimes(2);
    expect(items).toHaveBeenCalledTimes(2);

    remove.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      await expect(result.current.remove("list")).rejects.toThrow("offline");
    });
    expect(lists).toHaveBeenCalledTimes(2);
    expect(items).toHaveBeenCalledTimes(2);
    expect(invalidate).not.toHaveBeenCalled();

    remove.mockRejectedValueOnce(new StaleContextError("stale"));
    await act(async () => {
      await expect(result.current.remove("list")).rejects.toThrow("stale");
    });
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(lists).toHaveBeenCalledTimes(2);
    expect(items).toHaveBeenCalledTimes(2);
  });

  it("reports a created list only on success", async () => {
    jest.spyOn(TodoService, "list").mockResolvedValue([]);
    const lists = jest.spyOn(TodoService, "listLists").mockResolvedValue([]);
    const list = {
      id: "list",
      householdId: "h1",
      name: "Garden",
      isDefault: false,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };
    const create = jest
      .spyOn(TodoService, "createList")
      .mockResolvedValue(list);
    const onCreated = jest.fn();
    const { result } = renderHook(() => useTodoListsController(), {
      wrapper: scope(jest.fn()),
    });

    await act(() => result.current.create({ name: "Garden" }, onCreated));
    expect(onCreated).toHaveBeenCalledWith(list);
    expect(lists).toHaveBeenCalledTimes(2);
    create.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      await expect(
        result.current.create({ name: "Garden" }, onCreated),
      ).rejects.toThrow("offline");
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(lists).toHaveBeenCalledTimes(2);
  });
});
