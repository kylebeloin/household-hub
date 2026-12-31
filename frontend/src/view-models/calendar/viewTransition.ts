import { CalendarDisplay, CalendarView } from "./calendarLayout";

/** Transition types added when the calendar view changes, so each part can animate to match. Add new types to the root and add-button rules in global.css and AddButton's styles. */
export const CalendarTransition = {
  ExpandDays: "calendar-expand-days",
  /** Week or Day into Month: the visible dates shrink into their month cells. */
  ZoomOut: "calendar-zoom-out",
  /** Month into Week or Day: the dates grow back into column headings. */
  ZoomIn: "calendar-zoom-in",
  /** A timeline into its list: the list slides in from the end, the timeline out to the start. */
  ShowList: "calendar-show-list",
  /** A list back into its timeline, the reverse of `ShowList`. */
  ShowGrid: "calendar-show-grid",
  /** The month grid into its list: the selected day's events move to their place in the month. */
  MonthToList: "calendar-month-to-list",
  /** The month list into its grid: the selected day's events move back below the grid. */
  MonthToGrid: "calendar-month-to-grid",
  /** One list into another: the days both show move, and the rest slide in or out around them. */
  ChangeList: "calendar-change-list",
  /** The same view on later days: the page slides in from the end, as after a swipe left. */
  StepNext: "calendar-step-next",
  /** The same view on earlier days: the page slides in from the start, as after a swipe right. */
  StepPrevious: "calendar-step-previous",
} as const;

export type CalendarTransition =
  (typeof CalendarTransition)[keyof typeof CalendarTransition];

export interface ICalendarMode {
  view: CalendarView;
  display: CalendarDisplay;
  /** First day shown, `YYYY-MM-DD`. */
  start: string;
}

/** The animation for switching view or display, or `null` to switch without one. Add a case for each new animation. */
export function viewTransition(
  from: ICalendarMode,
  to: ICalendarMode,
  animate: boolean,
): CalendarTransition | null {
  const grids =
    from.display === CalendarDisplay.Grid &&
    to.display === CalendarDisplay.Grid;
  const lists =
    from.display === CalendarDisplay.List &&
    to.display === CalendarDisplay.List;
  const months =
    from.view === CalendarView.Month && to.view === CalendarView.Month;
  switch (true) {
    case !animate:
      return null;
    case from.view === to.view &&
      from.display === to.display &&
      from.start !== to.start:
      return to.start > from.start
        ? CalendarTransition.StepNext
        : CalendarTransition.StepPrevious;
    case grids &&
      from.view === CalendarView.Day &&
      to.view === CalendarView.Week:
    case grids &&
      from.view === CalendarView.Week &&
      to.view === CalendarView.Day:
      return CalendarTransition.ExpandDays;
    case grids && to.view === CalendarView.Month && !months:
      return CalendarTransition.ZoomOut;
    case grids && from.view === CalendarView.Month && !months:
      return CalendarTransition.ZoomIn;
    case lists && from.view !== to.view:
      return CalendarTransition.ChangeList;
    case months && to.display === CalendarDisplay.List && !lists:
      return CalendarTransition.MonthToList;
    case months && to.display === CalendarDisplay.Grid && !grids:
      return CalendarTransition.MonthToGrid;
    case from.view === to.view && to.display === CalendarDisplay.List && !lists:
      return CalendarTransition.ShowList;
    case from.view === to.view && to.display === CalendarDisplay.Grid && !grids:
      return CalendarTransition.ShowGrid;
    default:
      return null;
  }
}
