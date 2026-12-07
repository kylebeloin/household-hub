import { useState, useTransition } from "react";
import { useSearchParams } from "react-router";
import { useCalendars, useCalendarStore } from "../../contexts/calendar";
import { useCurrentHousehold } from "../../contexts/household";
import { useSignedInUser, useUserStore } from "../../contexts/user";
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
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const calendars = useCalendars();
  const userStore = useUserStore();
  const calendarStore = useCalendarStore();
  const [params, setParams] = useSearchParams();
  const [editor, setEditor] = useState<EventEditorState>({ mode: "closed" });
  const [isManaging, setIsManaging] = useState(false);
  // Unsaved visibility choices; `null` means the saved settings apply.
  const [hiddenDraft, setHiddenDraft] = useState<string[] | null>(null);
  const { isPending, submit, reset } = useSubmission<void>();
  const [isChangingRange, startRangeChange] = useTransition();

  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const today = Temporal.Now.plainDateISO(timeZone);
  const start = parseDate(params.get("date")) ?? today;
  const range = queryRange(start, agendaDays, timeZone);
  const savedHidden = user.settings.hiddenCalendarIds;
  const hiddenCalendarIds = hiddenDraft ?? savedHidden;
  const hidden = new Set(hiddenCalendarIds);
  const isFilterChanged =
    hidden.size !== savedHidden.length ||
    savedHidden.some((id) => !hidden.has(id));

  function goTo(date: Temporal.PlainDate) {
    setEditor({ mode: "closed" });
    startRangeChange(() =>
      setParams(date.equals(today) ? {} : { date: date.toString() }),
    );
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
    start: start.toString(),
    days: agendaDays,
    range,
    /** The previous range stays on screen while the next one loads. */
    isChangingRange,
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
    hiddenCalendarIds,
    toggleCalendar,
    /** True when the shown calendars differ from the saved settings. */
    isFilterChanged,
    saveFilter,
    resetFilter: () => setHiddenDraft(null),
    isSavingFilter: isPending || userStore.isRefreshing,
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
