import { describe, expect, it, jest } from "@jest/globals";
import type { ICalendarInput, ICalendarUpdate } from "../../models";
import { CalendarService } from "../../services/calendar";
import type { IHouseholdData } from "../../services/household";
import { calendars } from "./calendars";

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
    commands: calendars.commands({ household, write, refresh: jest.fn() }),
  };
}

describe("calendars", () => {
  it("loads the household's calendars", async () => {
    const list = jest.spyOn(CalendarService, "list").mockResolvedValue([]);
    const signal = new AbortController().signal;

    await expect(calendars.load(household, signal)).resolves.toEqual([]);
    expect(list).toHaveBeenCalledWith("h1", signal);
  });

  it("creates through a write", async () => {
    const input = { name: "Family" } as ICalendarInput;
    const create = jest
      .spyOn(CalendarService, "create")
      .mockResolvedValue(undefined as never);
    const { write, commands } = scope();

    await commands.create(input);

    expect(write).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith("h1", input);
  });

  it("updates through a write", async () => {
    const input = { name: "Work" } as ICalendarUpdate;
    const update = jest
      .spyOn(CalendarService, "update")
      .mockResolvedValue(undefined as never);
    const { write, commands } = scope();

    await commands.update("c1", input);

    expect(write).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith("h1", "c1", input);
  });

  it("removes through a write", async () => {
    const remove = jest.spyOn(CalendarService, "remove").mockResolvedValue();
    const { write, commands } = scope();

    await commands.remove("c1");

    expect(write).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("h1", "c1");
  });

  it("does not call the service when the write rejects before running it", async () => {
    const remove = jest.spyOn(CalendarService, "remove");
    const error = new Error("blocked");
    const commands = calendars.commands({
      household,
      refresh: jest.fn(),
      write: () => Promise.reject(error),
    });

    await expect(commands.remove("c1")).rejects.toBe(error);
    expect(remove).not.toHaveBeenCalled();
  });
});
