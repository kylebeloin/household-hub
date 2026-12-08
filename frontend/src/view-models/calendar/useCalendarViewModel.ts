import { useState, useTransition } from "react";
import { useSearchParams } from "react-router";
import { calendars as calendarResource } from "../../contexts/calendar";
import {
  useCurrentHousehold,
  useResourceStore,
  useResourceValue,
} from "../../contexts/household";
import { useSignedInUser, useUserStore } from "../../contexts/user";
import { StaleContextError } from "../../services/errors";
import { compactQuery, useMediaQuery } from "../../utils/media";
import { Temporal } from "../../utils/time";
import { useSubmission } from "../useSubmission";
import { parseDate, queryRange, viewerTimeZone } from "./calendarTime";
import { CalendarView, layoutFor, parseView } from "./calendarLayout";
import { useEventEditor } from "./useEventEditor";

/** The calendar page: which view and days are shown, which calendars are visible, and the editor. */
export function useCalendarViewModel() {
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const calendars = useResourceValue(calendarResource);
  const userStore = useUserStore();
  const calendarStore = useResourceStore(calendarResource);
  const [params, setParams] = useSearchParams();
  const events = useEventEditor();
  const [isManaging, setIsManaging] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  // Unsaved visibility choices; `null` means the saved settings apply.
  const [hiddenDraft, setHiddenDraft] = useState<string[] | null>(null);
  const { isPending, submit, reset } = useSubmission<void>();
  const [isChangingRange, startRangeChange] = useTransition();

  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const today = Temporal.Now.plainDateISO(timeZone);
  const view = parseView(params.get("view"));
  const anchor = parseDate(params.get("date")) ?? today;
  const compact = useMediaQuery(compactQuery);
  const layout = layoutFor(view, anchor, today, compact);
  const range = queryRange(layout.start, layout.days, timeZone);
  const savedHidden = user.settings.hiddenCalendarIds;
  const hiddenCalendarIds = hiddenDraft ?? savedHidden;
  const hidden = new Set(hiddenCalendarIds);
  const isFilterChanged =
    hidden.size !== savedHidden.length ||
    savedHidden.some((id) => !hidden.has(id));

  function show(nextView: CalendarView, date: Temporal.PlainDate) {
    const next: Record<string, string> = {};
    if (nextView !== CalendarView.Agenda) next.view = nextView;
    if (!date.equals(today)) next.date = date.toString();
    events.closeEditor();
    startRangeChange(() => setParams(next));
  }

  function toggleCalendar(calendarId: string) {
    const next = new Set(hidden);
    if (!next.delete(calendarId)) next.add(calendarId);
    setHiddenDraft([...next]);
  }

  /** Saves the shown calendars to user settings. Resolves to an error message, or `null` when saved or not run. */
  async function saveFilter(): Promise<string | null> {
    const result = await submit(() =>
      userStore.updateSettings(user, { hiddenCalendarIds }),
    );
    const error = result?.[1];
    if (!error) {
      if (result) setHiddenDraft(null);
      return null;
    }
    // The user store reloads; a later save must still run.
    if (error instanceof StaleContextError) {
      reset();
      return "Your account changed, so this was not saved.";
    }
    return "We couldn't save which calendars are shown. Please try again.";
  }

  return {
    timeZone,
    /** Phones: the week view shows fewer days and the toolbar is condensed. */
    compact,
    view,
    setView: (nextView: CalendarView) => show(nextView, anchor),
    /** Opens the day view at `date`, such as from a month cell's "+N more" or a week's day header. */
    showDay: (date: string) =>
      show(CalendarView.Day, Temporal.PlainDate.from(date)),
    start: layout.start.toString(),
    days: layout.days,
    month: layout.month,
    range,
    /** The previous range stays on screen while the next one loads. */
    isChangingRange,
    rangeLabel: layout.label,
    stepLabel: layout.stepLabel,
    isToday: layout.containsToday,
    /** Today's day of the month, shown on the day view's icon. */
    todayDay: today.day,
    previous: () => show(view, layout.previous),
    next: () => show(view, layout.next),
    goToToday: () => show(view, today),
    calendars: calendars.map((calendar) => ({
      ...calendar,
      visible: !hidden.has(calendar.id),
    })),
    hiddenCalendarIds,
    toggleCalendar,
    /** True when the shown calendars differ from the saved settings. */
    isFilterChanged,
    saveFilter,
    resetFilter: () => setHiddenDraft(null),
    isSavingFilter: isPending || userStore.isRefreshing,
    isRefreshing: calendarStore.isRefreshing,
    members: household.members,
    ...events,
    openCreate: () => events.openCreate(layout.newEventDate.toString()),
    isManaging,
    toggleManaging: () => setIsManaging((open) => !open),
    /** The calendar filter's sheet on phones. */
    isFiltering,
    toggleFiltering: () => setIsFiltering((open) => !open),
  };
}
