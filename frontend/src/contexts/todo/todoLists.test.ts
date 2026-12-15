import { describe, expect, it, jest } from "@jest/globals";
import type { IHouseholdData } from "../../services/household";
import { TodoService } from "../../services/todo";
import { todoLists } from "./todoLists";

const household: IHouseholdData = {
  id: "h1",
  name: "Home",
  timezone: "UTC",
  ownerUserId: null,
  members: [],
};

describe("todoLists", () => {
  it("loads lists for the current household", async () => {
    const load = jest.spyOn(TodoService, "listLists").mockResolvedValue([]);
    const signal = new AbortController().signal;
    await expect(todoLists.load(household, signal)).resolves.toEqual([]);
    expect(load).toHaveBeenCalledWith("h1", signal);
  });

  it("reports the created list only after a successful creation", async () => {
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
    const write = async (work: () => Promise<unknown>) => {
      await work();
    };
    const commands = todoLists.commands({
      household,
      write,
      refresh: jest.fn(),
    });

    await commands.create({ name: "Garden" }, onCreated);
    expect(onCreated).toHaveBeenCalledWith(list);
    create.mockRejectedValueOnce(new Error("offline"));
    await expect(
      commands.create({ name: "Garden" }, onCreated),
    ).rejects.toThrow("offline");
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it("refreshes items after a successful removal but not a failed one", async () => {
    const remove = jest.spyOn(TodoService, "removeList").mockResolvedValue();
    const refresh = jest.fn();
    const refreshLists = jest.fn();
    const write = jest.fn(
      async (work: () => Promise<unknown>, onSuccess?: () => void) => {
        await work();
        (onSuccess ?? refreshLists)();
      },
    );
    const commands = todoLists.commands({
      household,
      write,
      refresh: refreshLists,
    });

    await commands.remove("list", refresh);
    expect(remove).toHaveBeenCalledWith("h1", "list");
    expect(write).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
    );
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refreshLists).toHaveBeenCalledTimes(1);

    remove.mockRejectedValueOnce(new Error("offline"));
    await expect(commands.remove("list", refresh)).rejects.toThrow("offline");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refreshLists).toHaveBeenCalledTimes(1);
  });
});
