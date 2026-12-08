import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ContextType, type ReactNode } from "react";
import { calendars as calendarResource } from "../../contexts/calendar";
import { CurrentHouseholdContext } from "../../contexts/household";
import type { ICalendar, ICalendarInput, IHouseholdMember } from "../../models";
import { StaleContextError } from "../../services/errors";
import {
  calendarPalette,
  useCalendarManagerViewModel,
} from "./useCalendarManagerViewModel";

type CalendarStore = NonNullable<
  ContextType<typeof calendarResource.storeContext>
>;

function member(id: string, displayName: string): IHouseholdMember {
  return {
    id,
    email: `${id}@household.test`,
    displayName,
    role: "member",
    settings: {
      color: null,
      avatarUrl: null,
      timezone: null,
      hiddenCalendarIds: [],
    },
  };
}

const household = {
  id: "h1",
  name: "Home",
  timezone: "America/New_York",
  ownerUserId: "u1",
  members: [member("u1", "Alex")],
};

function calendar(
  id: string,
  ownerUserId: string | null,
  color: string,
): ICalendar {
  return {
    id,
    householdId: "h1",
    ownerUserId,
    name: id,
    color,
    source: "local",
    readOnly: false,
    createdAt: "",
    updatedAt: "",
  };
}

function render(calendars: ICalendar[], isRefreshing = false) {
  const commands = {
    create: jest.fn<(input: ICalendarInput) => Promise<void>>(async () => {}),
    update: jest.fn<(id: string, input: ICalendarInput) => Promise<void>>(
      async () => {},
    ),
    remove: jest.fn<(id: string) => Promise<void>>(async () => {}),
  };
  const store = {
    promise: Promise.resolve(calendars),
    refresh: jest.fn(),
    isRefreshing,
    ...commands,
  } as unknown as CalendarStore;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      CurrentHouseholdContext.Provider,
      { value: household },
      createElement(
        calendarResource.storeContext.Provider,
        { value: store },
        createElement(
          calendarResource.valueContext.Provider,
          { value: { value: calendars } },
          children,
        ),
      ),
    );
  const { result } = renderHook(() => useCalendarManagerViewModel(), {
    wrapper,
  });
  return { result, ...commands };
}

describe("useCalendarManagerViewModel", () => {
  it("names each calendar's owner", () => {
    const { result } = render([
      calendar("shared", null, calendarPalette[0]),
      calendar("mine", "u1", calendarPalette[1]),
      calendar("theirs", "gone", calendarPalette[2]),
    ]);
    expect(
      result.current.calendars.map(({ calendar, owner, ownerLabel }) => [
        calendar.id,
        owner?.id ?? null,
        ownerLabel,
      ]),
    ).toEqual([
      ["shared", null, "Shared"],
      ["mine", "u1", "Alex's"],
      ["theirs", null, "Former member's"],
    ]);
    expect(result.current.members).toBe(household.members);
  });

  it("offers the first unused colour, or the first when all are used", () => {
    expect(
      render([
        calendar("a", null, calendarPalette[0]),
        calendar("b", null, calendarPalette[2]),
      ]).result.current.nextColor,
    ).toBe(calendarPalette[1]);
    expect(
      render(
        calendarPalette.map((color, index) =>
          calendar(`${index}`, null, color),
        ),
      ).result.current.nextColor,
    ).toBe(calendarPalette[0]);
  });

  it("is busy while the calendars reload", () => {
    expect(render([], true).result.current.busy).toBe(true);
    expect(render([]).result.current.busy).toBe(false);
  });

  it("passes creates and updates to the store", async () => {
    const { result, create, update } = render([]);
    const input = { name: "Kids", color: "#ef4444" };
    await result.current.create(input);
    await result.current.update("c1", input);
    expect(create).toHaveBeenCalledWith(input);
    expect(update).toHaveBeenCalledWith("c1", input);
  });

  it("resolves a delete to no message when it succeeds", async () => {
    const { result, remove } = render([]);
    let message: string | null = "unset";
    await act(async () => {
      message = await result.current.remove("c1");
    });
    expect(message).toBeNull();
    expect(remove).toHaveBeenCalledWith("c1");
  });

  it("explains a failed delete", async () => {
    const { result, remove } = render([]);
    remove.mockRejectedValueOnce(new Error("offline"));
    let message: string | null = null;
    await act(async () => {
      message = await result.current.remove("c1");
    });
    expect(message).toBe("We couldn't delete this calendar. Please try again.");
  });

  it("lets later deletes run after the household changed", async () => {
    const { result, remove } = render([]);
    remove.mockRejectedValueOnce(new StaleContextError("stale"));
    let message: string | null = null;
    await act(async () => {
      message = await result.current.remove("c1");
    });
    expect(message).toBe(
      "Your household changed, so this calendar was not deleted.",
    );
    await act(async () => {
      message = await result.current.remove("c2");
    });
    expect(message).toBeNull();
    expect(remove).toHaveBeenLastCalledWith("c2");
  });
});
