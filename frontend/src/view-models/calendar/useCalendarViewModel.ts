import { useState } from "react";
import { calendars as calendarResource } from "../../contexts/calendar";
import {
  useCurrentHousehold,
  useResourceStore,
  useResourceValue,
} from "../../contexts/household";
import { useSignedInUser, useUserStore } from "../../contexts/user";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";
import { useCalendarNavigationViewModel } from "./useCalendarNavigationViewModel";
import { useEventEditor } from "./useEventEditor";

/** The calendar page: which view and days are shown, which calendars are visible, and the editor. */
export function useCalendarViewModel(dayWeekStrip = false) {
  const user = useSignedInUser();
  const calendars = useResourceValue(calendarResource);
  const userStore = useUserStore();
  const calendarStore = useResourceStore(calendarResource);
  const events = useEventEditor();
  const navigation = useCalendarNavigationViewModel(
    events.closeEditor,
    dayWeekStrip,
  );
  const [isManaging, setIsManaging] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  // Unsaved visibility choices; `null` means the saved settings apply.
  const [hiddenDraft, setHiddenDraft] = useState<string[] | null>(null);
  const { isPending, submit, reset } = useSubmission<void>();
  const { members } = useCurrentHousehold();
  const savedHidden = user.settings.hiddenCalendarIds;
  const hiddenCalendarIds = hiddenDraft ?? savedHidden;
  const hidden = new Set(hiddenCalendarIds);
  const isFilterChanged =
    hidden.size !== savedHidden.length ||
    savedHidden.some((id) => !hidden.has(id));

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
    ...navigation,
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
    members,
    ...events,
    openCreate: () => events.openCreate(navigation.newEventDate),
    isManaging,
    toggleManaging: () => setIsManaging((open) => !open),
    /** The calendar filter's sheet on phones. */
    isFiltering,
    toggleFiltering: () => setIsFiltering((open) => !open),
  };
}
