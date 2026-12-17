import { describe, expect, it, jest } from "@jest/globals";
import type { CalendarEventInput, OccurrenceInput } from "../../models";
import { CalendarEventService } from "../../services/calendar";
import type { IHouseholdData } from "../../services/household";
import { calendarEvents } from "./calendarEvents";

const household: IHouseholdData = {
  id: "h1",
  name: "Home",
  timezone: "America/New_York",
  ownerUserId: null,
  members: [],
};

const event = { title: "Dentist" } as unknown as CalendarEventInput;
const occurrence = { title: "Dentist" } as unknown as OccurrenceInput;
const start = "2026-12-08T14:00:00Z";

type Commands = ReturnType<typeof calendarEvents.commands>;

function scope() {
  const write = jest.fn(async (work: () => Promise<unknown>) => {
    await work();
  });
  return {
    write,
    commands: calendarEvents.commands({ household, write }),
  };
}

describe("calendarEvents", () => {
  it("loads the occurrences in the provider's range", async () => {
    const list = jest
      .spyOn(CalendarEventService, "list")
      .mockResolvedValue([]);
    const signal = new AbortController().signal;
    const range = { from: "2026-12-01", to: "2026-12-31" };

    await expect(
      calendarEvents.load(household, signal, range),
    ).resolves.toEqual([]);
    expect(list).toHaveBeenCalledWith("h1", range, signal);
  });

  it("keys equal ranges equally and different ranges apart", () => {
    const december = calendarEvents.key({
      from: "2026-12-01",
      to: "2026-12-31",
    });

    expect(calendarEvents.key({ from: "2026-12-01", to: "2026-12-31" })).toBe(
      december,
    );
    expect(
      calendarEvents.key({ from: "2026-12-01", to: "2027-01-01" }),
    ).not.toBe(december);
    expect(
      calendarEvents.key({ from: "2026-11-30", to: "2026-12-31" }),
    ).not.toBe(december);
    expect(
      calendarEvents.key({
        from: "2026-12-01",
        to: "2026-12-31",
        calendarIds: ["c2", "c1"],
      }),
    ).toBe(
      calendarEvents.key({
        from: "2026-12-01",
        to: "2026-12-31",
        calendarIds: ["c1", "c2"],
      }),
    );
    expect(
      calendarEvents.key({
        from: "2026-12-01",
        to: "2026-12-31",
        calendarIds: ["c1"],
      }),
    ).not.toBe(december);
  });

  it.each([
    {
      command: "create",
      method: "create" as const,
      run: (c: Commands) => c.create(event),
      args: ["h1", event],
    },
    {
      command: "replace",
      method: "replace" as const,
      run: (c: Commands) => c.replace("e1", event),
      args: ["h1", "e1", event],
    },
    {
      command: "remove",
      method: "remove" as const,
      run: (c: Commands) => c.remove("e1"),
      args: ["h1", "e1"],
    },
    {
      command: "updateOccurrence",
      method: "updateOccurrence" as const,
      run: (c: Commands) => c.updateOccurrence("e1", start, occurrence),
      args: ["h1", "e1", start, occurrence],
    },
    {
      command: "cancelOccurrence",
      method: "cancelOccurrence" as const,
      run: (c: Commands) => c.cancelOccurrence("e1", start),
      args: ["h1", "e1", start],
    },
    {
      command: "replaceFollowing",
      method: "replaceFollowing" as const,
      run: (c: Commands) => c.replaceFollowing("e1", start, event),
      args: ["h1", "e1", start, event],
    },
    {
      command: "deleteFollowing",
      method: "deleteFollowing" as const,
      run: (c: Commands) => c.deleteFollowing("e1", start),
      args: ["h1", "e1", start],
    },
  ])("$command runs through a write", async ({ method, run, args }) => {
    const service = jest
      .spyOn(CalendarEventService, method)
      .mockResolvedValue(undefined as never);
    const { write, commands } = scope();

    await run(commands);

    expect(write).toHaveBeenCalledTimes(1);
    expect(service.mock.calls).toEqual([args]);
  });

  it("reads a series without a write, so nothing reloads", async () => {
    const series = { id: "e1" };
    const get = jest
      .spyOn(CalendarEventService, "get")
      .mockResolvedValue(series as never);
    const { write, commands } = scope();

    await expect(commands.getSeries("e1")).resolves.toBe(series);
    expect(get).toHaveBeenCalledWith("h1", "e1");
    expect(write).not.toHaveBeenCalled();
  });
});
