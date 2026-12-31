import { describe, expect, it } from "@jest/globals";
import { CalendarDisplay, CalendarView } from "./calendarLayout";
import { CalendarTransition, viewTransition } from "./viewTransition";

const { Day, Week, Month } = CalendarView;
const { Grid, List } = CalendarDisplay;

describe("viewTransition", () => {
  it.each([
    [Day, Grid, Week, Grid, CalendarTransition.ExpandDays],
    [Week, Grid, Month, Grid, CalendarTransition.ZoomOut],
    [Month, Grid, Day, Grid, CalendarTransition.ZoomIn],
    [Week, Grid, Week, List, CalendarTransition.ShowList],
    [Day, List, Day, Grid, CalendarTransition.ShowGrid],
    [Month, Grid, Month, List, CalendarTransition.MonthToList],
    [Month, List, Month, Grid, CalendarTransition.MonthToGrid],
    [Day, List, Month, List, CalendarTransition.ChangeList],
  ])(
    "animates %s %s into %s %s with %s",
    (fromView, fromDisplay, toView, toDisplay, expected) => {
      expect(
        viewTransition(
          { view: fromView, display: fromDisplay, start: "2026-05-14" },
          { view: toView, display: toDisplay, start: "2026-05-14" },
          true,
        ),
      ).toBe(expected);
    },
  );

  it.each([
    ["2026-05-15", CalendarTransition.StepNext],
    ["2026-05-13", CalendarTransition.StepPrevious],
  ])("slides to a view starting on %s with %s", (start, expected) => {
    expect(
      viewTransition(
        { view: Day, display: List, start: "2026-05-14" },
        { view: Day, display: List, start },
        true,
      ),
    ).toBe(expected);
  });

  it("switches without an animation when animations are off", () => {
    expect(
      viewTransition(
        { view: Day, display: Grid, start: "2026-05-14" },
        { view: Week, display: Grid, start: "2026-05-14" },
        false,
      ),
    ).toBe(null);
  });
});
