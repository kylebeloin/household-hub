import { CalendarView } from "./calendarLayout";

/** Transition types added when the calendar view changes, so each part can animate to match. */
export const CalendarTransition = {
  ExpandDays: "calendar-expand-days",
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
      return CalendarTransition.ExpandDays;
    default:
      return null;
  }
}
