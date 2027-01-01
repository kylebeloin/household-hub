import { addTransitionType, useTransition } from "react";
import { useSearchParams } from "react-router";
import { useCurrentHousehold } from "../../contexts/household";
import { useSignedInUser } from "../../contexts/user";
import { compactQuery, useMediaQuery } from "../../utils/media";
import { supportsNestedViewTransitions } from "../../utils/motion";
import { Temporal } from "../../utils/time";
import { parseDate, queryRange, viewerTimeZone } from "./calendarTime";
import {
  CalendarDisplay,
  CalendarView,
  layoutFor,
  parseDisplay,
  parseView,
} from "./calendarLayout";
import { viewTransition } from "./viewTransition";

/** Navigation state independent of the calendar list and event data. */
export function useCalendarNavigationViewModel(onNavigate?: () => void) {
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const [params, setParams] = useSearchParams();
  const [isChangingRange, startRangeChange] = useTransition();
  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const today = Temporal.Now.plainDateISO(timeZone);
  const view = parseView(params.get("view"));
  const display = parseDisplay(params);
  const list = display === CalendarDisplay.List;
  const anchor = parseDate(params.get("date")) ?? today;
  const compact = useMediaQuery(compactQuery);
  // When views animate, the timeline stays mounted so its days can move.
  const animatesViews = supportsNestedViewTransitions;
  const layout = layoutFor(view, anchor, today, compact, list);
  const selectedMonthDate = compact && layout.month ? anchor.toString() : null;
  const range = queryRange(layout.start, layout.days, timeZone);

  /** Shows `nextView` on `date`, with the animation for the change if there is one. */
  function show(
    nextView: CalendarView,
    date: Temporal.PlainDate,
    nextDisplay: CalendarDisplay = display,
  ) {
    const nextList = nextDisplay === CalendarDisplay.List;
    const transition = viewTransition(
      { view, display, start: layout.start.toString() },
      {
        view: nextView,
        display: nextDisplay,
        start: layoutFor(
          nextView,
          date,
          today,
          compact,
          nextList,
        ).start.toString(),
      },
      animatesViews,
    );
    const next: Record<string, string> = {};
    if (nextView !== CalendarView.Day) next.view = nextView;
    if (!date.equals(today)) next.date = date.toString();
    if (nextList) next.display = nextDisplay;
    onNavigate?.();
    startRangeChange(() => {
      if (transition) addTransitionType(transition);
      setParams(next);
    });
  }

  return {
    timeZone,
    compact,
    view,
    /** Lists the view's events in place of its timeline or grid. */
    list,
    animatesViews,
    /** The chosen date; lists show it, even when empty, and keep it in view. */
    date: anchor.toString(),
    /** Switches view on the same date. */
    transitionView: (nextView: CalendarView) => show(nextView, anchor),
    toggleList: () =>
      show(view, anchor, list ? CalendarDisplay.Grid : CalendarDisplay.List),
    showDay: (date: string) =>
      show(CalendarView.Day, Temporal.PlainDate.from(date)),
    showMonth: (date: string) =>
      show(CalendarView.Month, Temporal.PlainDate.from(date)),
    start: layout.start.toString(),
    days: layout.days,
    month: layout.month,
    selectedMonthDate,
    range,
    isChangingRange,
    rangeLabel: layout.label,
    monthLabel: anchor.toLocaleString(undefined, { month: "long" }),
    yearLabel:
      anchor.year === today.year
        ? null
        : anchor.toLocaleString(undefined, { year: "numeric" }),
    stepLabel: layout.stepLabel,
    isToday: selectedMonthDate ? anchor.equals(today) : layout.containsToday,
    previous: () => show(view, layout.previous),
    next: () => show(view, layout.next),
    goToToday: () => show(view, today),
    newEventDate: layout.newEventDate.toString(),
  };
}
