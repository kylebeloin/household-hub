import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { calendars as calendarResource } from "../../contexts/calendar";
import { CurrentHouseholdContext } from "../../contexts/household";
import { SignedInUserContext } from "../../contexts/user";
import type { ICalendar, IHouseholdMember, IUser } from "../../models";
import { useKioskViewModel } from "./useKioskViewModel";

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
  members: [member("u1", "Alex"), member("u2", "Sam")],
};

const user: IUser = {
  id: "u1",
  householdId: "h1",
  email: "alex@household.test",
  displayName: "Alex",
  role: "admin",
  createdAt: "",
  settings: {
    color: null,
    avatarUrl: null,
    timezone: null,
    hiddenCalendarIds: ["c2"],
  },
};

function calendar(id: string): ICalendar {
  return {
    id,
    householdId: "h1",
    ownerUserId: null,
    name: id,
    color: "#ef4444",
    source: "local",
    readOnly: false,
    createdAt: "",
    updatedAt: "",
  };
}

const anchor = { top: 0, left: 0, width: 10, height: 10 };

function render(now: string, url = "/") {
  jest.useFakeTimers({ now: new Date(now) });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      MemoryRouter,
      { initialEntries: [url] },
      createElement(
        SignedInUserContext.Provider,
        { value: user },
        createElement(
          CurrentHouseholdContext.Provider,
          { value: household },
          createElement(
            calendarResource.valueContext.Provider,
            { value: { value: [calendar("c1"), calendar("c2")] } },
            children,
          ),
        ),
      ),
    );
  return renderHook(
    () => ({ vm: useKioskViewModel(), location: useLocation() }),
    { wrapper },
  ).result;
}

afterEach(() => {
  jest.useRealTimers();
});

describe("useKioskViewModel", () => {
  it("shows the time and date in the household's zone", () => {
    const { vm } = render("2026-12-08T17:05:00Z").current;
    expect(vm.timeZone).toBe("America/New_York");
    expect(vm.time).toMatch(/^12:05\sPM$/);
    expect(vm.isoTime).toBe("2026-12-08T12:05");
    expect(vm.dateLabel).toBe("Tuesday, December 8");
    expect(vm.range).toEqual({
      from: "2026-12-07T05:00:00Z",
      to: "2026-12-17T05:00:00Z",
    });
    expect(vm.calendars.map((item) => [item.id, item.visible])).toEqual([
      ["c1", true],
      ["c2", false],
    ]);
  });

  it("moves to the next minute as time passes", () => {
    const result = render("2026-12-08T17:05:30Z");
    act(() => {
      jest.advanceTimersByTime(30_000);
    });
    expect(result.current.vm.isoTime).toBe("2026-12-08T12:06");
  });

  it("shows one member's day from the address, ignoring former members", () => {
    expect(
      render("2026-12-08T17:00:00Z", "/?person=u2").current.vm.personId,
    ).toBe("u2");
    expect(
      render("2026-12-08T17:00:00Z", "/?person=gone").current.vm.personId,
    ).toBeNull();
  });

  it("sets and clears the person in the address", () => {
    const result = render("2026-12-08T17:00:00Z");
    act(() => result.current.vm.setPerson("u1"));
    expect(result.current.location.search).toBe("?person=u1");
    expect(result.current.vm.personId).toBe("u1");
    act(() => result.current.vm.setPerson(null));
    expect(result.current.location.search).toBe("");
    expect(result.current.vm.personId).toBeNull();
  });

  it("adds today's event at the next hour", () => {
    const result = render("2026-12-08T17:05:00Z");
    act(() => result.current.vm.add("2026-12-08", anchor));
    expect(result.current.vm.editor).toEqual({
      mode: "quick",
      date: "2026-12-08",
      time: "13:00",
      anchor,
    });
  });

  it("adds an all-day event on another day or late at night", () => {
    const result = render("2026-12-08T17:05:00Z");
    act(() => result.current.vm.add("2026-12-09", anchor));
    expect(result.current.vm.editor).toMatchObject({ time: undefined });

    // 23:30 on New Year's Eve: no hour is left today.
    const late = render("2027-01-01T04:30:00Z");
    act(() => late.current.vm.add("2026-12-31", anchor));
    expect(late.current.vm.editor).toMatchObject({
      mode: "quick",
      date: "2026-12-31",
      time: undefined,
    });
  });
});
