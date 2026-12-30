import { CalendarView } from "./calendarLayout";

/** Transition types added when the calendar view changes, so each part can animate to match. */
export const CalendarTransition = {
  ExpandDays: "calendar-expand-days",
  /** Week or Day into Month: the visible dates shrink into their month cells. */
  ZoomOut: "calendar-zoom-out",
  /** Month into Week or Day: the dates grow back into column headings. */
  ZoomIn: "calendar-zoom-in",
} as const;

export type CalendarTransition =
  (typeof CalendarTransition)[keyof typeof CalendarTransition];

/** The animation for switching views, or `null` to switch without one. Add a case for each new animation. */
export function viewTransition(
  from: CalendarView,
  to: CalendarView,
  animate: boolean,
): CalendarTransition | null {
  switch (true) {
    case !animate:
      return null;
    case from === CalendarView.Day && to === CalendarView.Week:
    case from === CalendarView.Week && to === CalendarView.Day:
      return CalendarTransition.ExpandDays;
    case from !== CalendarView.Month && to === CalendarView.Month:
      return CalendarTransition.ZoomOut;
    case from === CalendarView.Month && to !== CalendarView.Month:
      return CalendarTransition.ZoomIn;
    default:
      return null;
  }
}
