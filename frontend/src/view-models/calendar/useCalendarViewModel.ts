import { useState } from "react";
import { useSearchParams } from "react-router";
import { useCalendars, useCalendarStore } from "../../contexts/calendar";
import { useHousehold } from "../../contexts/household";
import { useUser, useUserStore } from "../../contexts/user";
import type { CalendarEventOccurrence } from "../../models";
import { StaleContextError } from "../../services/errors";
import { Temporal } from "../../utils/time";
import { useSubmission } from "../useSubmission";
import {
  agendaDays,
  formatShortDate,
  parseDate,
  queryRange,
  viewerTimeZone,
} from "./calendarTime";
import type { EventEditorState } from "./EventEditorState";

/** The calendar page: which days are shown, which calendars are visible, and the editor. */
export function useCalendarViewModel() {
  const user = useUser();
  const household = useHousehold();
  const calendars = useCalendars();
  const userStore = useUserStore();
  const calendarStore = useCalendarStore();
  const [params, setParams] = useSearchParams();
  const [editor, setEditor] = useState<EventEditorState>({ mode: "closed" });
  const [isManaging, setIsManaging] = useState(false);
  const { isPending, submit, reset } = useSubmission<void>();
  if (!user || !household) throw new Error("No household is loaded");
  const signedIn = user;

  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const today = Temporal.Now.plainDateISO(timeZone);
  const start = parseDate(params.get("date")) ?? today;
  const range = queryRange(start, agendaDays, timeZone);
  const hidden = new Set(user.settings.hiddenCalendarIds);

  function goTo(date: Temporal.PlainDate) {
    setEditor({ mode: "closed" });
    setParams(date.equals(today) ? {} : { date: date.toString() });
  }

  /** Resolves to an error message, or `null` when it was saved or did not run. */
  async function toggleCalendar(calendarId: string): Promise<string | null> {
    const next = new Set(hidden);
    if (!next.delete(calendarId)) next.add(calendarId);
    const result = await submit(() =>
      userStore.updateSettings(signedIn, { hiddenCalendarIds: [...next] }),
    );
    const error = result?.[1];
    if (!error) return null;
    // The user store reloads; later toggles must still run.
    if (error instanceof StaleContextError) {
      reset();
      return "Your account changed, so this was not saved.";
    }
    return "We couldn't save which calendars are shown. Please try again.";
  }

  return {
    timeZone,
    start: start.toString(),
    days: agendaDays,
    range,
    /** Changes whenever the loaded range does; key the events provider with it. */
    rangeKey: `${range.from}/${range.to}`,
    rangeLabel: `${formatShortDate(start)} – ${formatShortDate(
      start.add({ days: agendaDays - 1 }),
    )}`,
    isToday: start.equals(today),
    previous: () => goTo(start.subtract({ days: agendaDays })),
    next: () => goTo(start.add({ days: agendaDays })),
    goToToday: () => goTo(today),
    calendars: calendars.map((calendar) => ({
      ...calendar,
      visible: !hidden.has(calendar.id),
    })),
    hiddenCalendarIds: user.settings.hiddenCalendarIds,
    toggleCalendar,
    isTogglingCalendar: isPending || userStore.isRefreshing,
    isRefreshing: calendarStore.isRefreshing,
    members: household.members,
    editor,
    openCreate: () => setEditor({ mode: "create", date: start.toString() }),
    openEdit: (occurrence: CalendarEventOccurrence) =>
      setEditor({ mode: "edit", occurrence }),
    closeEditor: () => setEditor({ mode: "closed" }),
    isManaging,
    toggleManaging: () => setIsManaging((open) => !open),
  };
}
