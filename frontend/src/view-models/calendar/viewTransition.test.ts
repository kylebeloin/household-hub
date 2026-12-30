import { describe, expect, it } from "@jest/globals";
import { CalendarView } from "./calendarLayout";
import { CalendarTransition, viewTransition } from "./viewTransition";

describe("viewTransition", () => {
  it("expands Day into the multi-day view", () => {
    expect(viewTransition(CalendarView.Day, CalendarView.Week, true)).toBe(
      CalendarTransition.ExpandDays,
    );
  });

  it("switches without an animation when animations are off", () => {
    expect(viewTransition(CalendarView.Day, CalendarView.Week, false)).toBe(
      null,
    );
  });

  it("switches without an animation between other views", () => {
    expect(viewTransition(CalendarView.Week, CalendarView.Day, true)).toBe(
      null,
    );
    expect(viewTransition(CalendarView.Day, CalendarView.Month, true)).toBe(
      null,
    );
  });
});
