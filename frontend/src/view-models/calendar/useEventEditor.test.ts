import { describe, expect, it } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import type { CalendarEventOccurrence } from "../../models";
import { useEventEditor } from "./useEventEditor";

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
  allDay: true,
  startDate: "2026-12-08",
  endDate: "2026-12-09",
  originalStart: "2026-12-08",
};

const anchor = { top: 10, left: 20, width: 30, height: 40 };

describe("useEventEditor", () => {
  it("starts closed", () => {
    const { result } = renderHook(() => useEventEditor());
    expect(result.current.editor).toEqual({ mode: "closed" });
  });

  it("carries quick create on to the full form, then closes", () => {
    const { result } = renderHook(() => useEventEditor());
    act(() => result.current.openQuickCreate("2026-12-08", anchor, "14:00"));
    expect(result.current.editor).toEqual({
      mode: "quick",
      date: "2026-12-08",
      time: "14:00",
      anchor,
    });
    const prefill = { title: "Swim", calendarId: "c1" };
    act(() => result.current.moreOptions("2026-12-08", "14:00", prefill));
    expect(result.current.editor).toEqual({
      mode: "create",
      date: "2026-12-08",
      time: "14:00",
      prefill,
    });
    act(() => result.current.closeEditor());
    expect(result.current.editor).toEqual({ mode: "closed" });
  });

  it("replaces one overlay with the next", () => {
    const { result } = renderHook(() => useEventEditor());
    act(() => result.current.openSummary(occurrence, anchor));
    expect(result.current.editor).toEqual({
      mode: "summary",
      occurrence,
      anchor,
    });
    act(() => result.current.openEdit(occurrence));
    expect(result.current.editor).toEqual({ mode: "edit", occurrence });
    act(() => result.current.openDelete(occurrence));
    expect(result.current.editor).toEqual({ mode: "delete", occurrence });
    act(() => result.current.openCreate("2026-12-31"));
    expect(result.current.editor).toEqual({
      mode: "create",
      date: "2026-12-31",
    });
  });
});
