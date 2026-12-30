import { useTransition } from "react";
import { useSearchParams } from "react-router";
import { useCurrentHousehold } from "../../contexts/household";
import { useSignedInUser } from "../../contexts/user";
import { compactQuery, useMediaQuery } from "../../utils/media";
import { Temporal } from "../../utils/time";
import { parseDate, queryRange, viewerTimeZone } from "./calendarTime";
import {
  CalendarView,
  layoutFor,
  parseView,
  startOfWeek,
} from "./calendarLayout";

/** Navigation state independent of the calendar list and event data. */
export function useCalendarNavigationViewModel(onNavigate?: () => void) {
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const [params, setParams] = useSearchParams();
  const [isChangingRange, startRangeChange] = useTransition();
  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const today = Temporal.Now.plainDateISO(timeZone);
  const view = parseView(params.get("view"));
  const anchor = parseDate(params.get("date")) ?? today;
  const compact = useMediaQuery(compactQuery);
  const layout = layoutFor(view, anchor, today, compact);
  const selectedMonthDate =
    compact && view === CalendarView.Month ? anchor.toString() : null;
  // Both strips need event dots outside the displayed date range.
  const wholeWeek = view === CalendarView.Day;
  const from =
    view === CalendarView.Agenda || wholeWeek
      ? startOfWeek(anchor)
      : layout.start;
  const range = queryRange(
    from,
    wholeWeek ? 7 : layout.days + layout.start.since(from).days,
    timeZone,
  );

  function show(nextView: CalendarView, date: Temporal.PlainDate) {
    const next: Record<string, string> = {};
    if (nextView !== CalendarView.Agenda) next.view = nextView;
    if (!date.equals(today)) next.date = date.toString();
    onNavigate?.();
    startRangeChange(() => setParams(next));
  }

  return {
    timeZone,
    compact,
    view,
    setView: (nextView: CalendarView) => show(nextView, anchor),
    showAgenda: (date: string) =>
      show(CalendarView.Agenda, Temporal.PlainDate.from(date)),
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
