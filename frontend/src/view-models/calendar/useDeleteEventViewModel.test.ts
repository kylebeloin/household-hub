import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ContextType, type ReactNode } from "react";
import { calendarEvents } from "../../contexts/calendar";
import type { CalendarEventOccurrence } from "../../models";
import { StaleContextError } from "../../services/errors";
import { EditScope } from "./EditScope";
import { useDeleteEventViewModel } from "./useDeleteEventViewModel";

type EventStore = NonNullable<ContextType<typeof calendarEvents.storeContext>>;

const occurrence: CalendarEventOccurrence = {
  id: "e1",
  calendarId: "c1",
  title: "Swim",
  location: null,
  timezone: "America/New_York",
  rrule: null,
  attendeeUserIds: [],
  createdBy: null,
  createdAt: "",
  updatedAt: "",
  allDay: false,
  startsAt: "2026-12-08T14:00:00Z",
  endsAt: "2026-12-08T15:00:00Z",
  originalStart: "2026-12-08T14:00:00Z",
};

const recurring = { ...occurrence, rrule: "FREQ=WEEKLY;BYDAY=TU" };

function render(target: CalendarEventOccurrence) {
  const commands = {
    remove: jest.fn<(id: string) => Promise<void>>(async () => {}),
    cancelOccurrence: jest.fn<(id: string, start: string) => Promise<void>>(
      async () => {},
    ),
    deleteFollowing: jest.fn<(id: string, start: string) => Promise<void>>(
      async () => {},
    ),
  };
  const store = {
    promise: Promise.resolve([]),
    refresh: jest.fn(),
    isRefreshing: false,
    ...commands,
  } as unknown as EventStore;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      calendarEvents.storeContext.Provider,
      { value: store },
      children,
    );
  const { result } = renderHook(() => useDeleteEventViewModel(target), {
    wrapper,
  });
  return { result, ...commands };
}

describe("useDeleteEventViewModel", () => {
  it("deletes a one-off event outright", async () => {
    const { result, remove } = render(occurrence);
    expect(result.current).toMatchObject({
      title: "Swim",
      isRecurring: false,
      scope: EditScope.All,
      prompt: "Delete this event?",
    });
    let deleted = false;
    await act(async () => {
      deleted = await result.current.remove();
    });
    expect(deleted).toBe(true);
    expect(remove).toHaveBeenCalledWith("e1");
  });

  it("cancels one occurrence of a series by default", async () => {
    const { result, cancelOccurrence, remove } = render(recurring);
    expect(result.current.scope).toBe(EditScope.This);
    expect(result.current.prompt).toBe("Delete this occurrence?");
    await act(async () => {
      await result.current.remove();
    });
    expect(cancelOccurrence).toHaveBeenCalledWith("e1", "2026-12-08T14:00:00Z");
    expect(remove).not.toHaveBeenCalled();
  });

  it("deletes the following occurrences or the whole series by scope", async () => {
    const { result, deleteFollowing, remove } = render(recurring);
    act(() => result.current.setScope(EditScope.Following));
    expect(result.current.prompt).toBe(
      "Delete this and all following occurrences?",
    );
    await act(async () => {
      await result.current.remove();
    });
    expect(deleteFollowing).toHaveBeenCalledWith("e1", "2026-12-08T14:00:00Z");
    act(() => result.current.setScope(EditScope.All));
    await act(async () => {
      await result.current.remove();
    });
    expect(remove).toHaveBeenCalledWith("e1");
  });

  it("shows an error when the delete fails", async () => {
    const { result, remove } = render(occurrence);
    remove.mockRejectedValueOnce(new Error("offline"));
    let deleted = true;
    await act(async () => {
      deleted = await result.current.remove();
    });
    expect(deleted).toBe(false);
    expect(result.current.error).toBe(
      "We couldn't delete this event. Please try again.",
    );
    await act(async () => {
      deleted = await result.current.remove();
    });
    expect(deleted).toBe(true);
    expect(result.current.error).toBe("");
  });

  it("lets a delete run again after the household changed", async () => {
    const { result, remove } = render(occurrence);
    remove.mockRejectedValueOnce(new StaleContextError("stale"));
    await act(async () => {
      await result.current.remove();
    });
    expect(result.current.error).toBe(
      "Your household changed, so this event was not deleted.",
    );
    let deleted = false;
    await act(async () => {
      deleted = await result.current.remove();
    });
    expect(deleted).toBe(true);
    expect(remove).toHaveBeenCalledTimes(2);
  });
});
