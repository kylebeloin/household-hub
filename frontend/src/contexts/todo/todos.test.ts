import { describe, expect, it, jest } from "@jest/globals";
import type { ITodoInput, ITodoUpdate } from "../../models";
import type { IHouseholdData } from "../../services/household";
import { TodoService } from "../../services/todo";
import { todos } from "./todos";

const household: IHouseholdData = {
  id: "h1",
  name: "Home",
  timezone: "America/New_York",
  ownerUserId: null,
  members: [],
};

function scope() {
  const write = jest.fn(async (work: () => Promise<unknown>) => {
    await work();
  });
  return {
    write,
    commands: todos.commands({ household, write, refresh: jest.fn() }),
  };
}

describe("todos", () => {
  it("loads the household's to-dos", async () => {
    const list = jest.spyOn(TodoService, "list").mockResolvedValue([]);
    const signal = new AbortController().signal;

    await expect(todos.load(household, signal)).resolves.toEqual([]);
    expect(list).toHaveBeenCalledWith("h1", signal);
  });

  it("creates through a write", async () => {
    const input = { title: "Call the plumber" } as ITodoInput;
    const create = jest
      .spyOn(TodoService, "create")
      .mockResolvedValue(undefined as never);
    const { write, commands } = scope();

    await commands.create(input);

    expect(write).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith("h1", input);
  });

  it("updates through a write", async () => {
    const input = { completed: true } as ITodoUpdate;
    const update = jest
      .spyOn(TodoService, "update")
      .mockResolvedValue(undefined as never);
    const { write, commands } = scope();

    await commands.update("t1", input);

    expect(write).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith("h1", "t1", input);
  });

  it("removes through a write", async () => {
    const remove = jest.spyOn(TodoService, "remove").mockResolvedValue();
    const { write, commands } = scope();

    await commands.remove("t1");

    expect(write).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("h1", "t1");
  });
});
