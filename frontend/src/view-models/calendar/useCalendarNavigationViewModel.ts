import { addTransitionType, useTransition } from "react";
import { useSearchParams } from "react-router";
import { useCurrentHousehold } from "../../contexts/household";
import { useSignedInUser } from "../../contexts/user";
import { compactQuery, useMediaQuery } from "../../utils/media";
import { supportsNestedViewTransitions } from "../../utils/motion";
import { Temporal } from "../../utils/time";
import { parseDate, queryRange, viewerTimeZone } from "./calendarTime";
import { CalendarView, layoutFor, parseView } from "./calendarLayout";
import { viewTransition, type CalendarTransition } from "./viewTransition";

/** Navigation state independent of the calendar list and event data. */
export function useCalendarNavigationViewModel(onNavigate?: () => void) {
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const [params, setParams] = useSearchParams();
  const [isChangingRange, startRangeChange] = useTransition();
  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const today = Temporal.Now.plainDateISO(timeZone);
  const viewParam = params.get("view");
  const view = parseView(viewParam);
  // `view=agenda` links predate the list toggle; they open the day's list.
  const list = params.has("list") || viewParam === "agenda";
  const anchor = parseDate(params.get("date")) ?? today;
  const compact = useMediaQuery(compactQuery);
  // Only phones animate between views; their timeline stays mounted so its days can move.
  const animatesViews = compact && supportsNestedViewTransitions;
  const layout = layoutFor(view, anchor, today, compact, list);
  const selectedMonthDate = compact && layout.month ? anchor.toString() : null;
  const range = queryRange(layout.start, layout.days, timeZone);

  function show(
    nextView: CalendarView,
    date: Temporal.PlainDate,
    {
      transition = null,
      asList = list,
    }: { transition?: CalendarTransition | null; asList?: boolean } = {},
  ) {
    const next: Record<string, string> = {};
    if (nextView !== CalendarView.Day) next.view = nextView;
    if (!date.equals(today)) next.date = date.toString();
    if (asList) next.list = "";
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
    /** Switches view on the same date, with the matching animation if there is one. */
    transitionView: (nextView: CalendarView) =>
      show(nextView, anchor, {
        transition: viewTransition(view, nextView, animatesViews && !list),
      }),
    toggleList: () => show(view, anchor, { asList: !list }),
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
