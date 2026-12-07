import { useEffect, useEffectEvent } from "react";
import type { ICalendar, ICalendarInput, ICalendarUpdate } from "../../models";
import { CalendarService } from "../../services/calendar";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import { useResource } from "../../utils/resource";
import { tryCatch } from "../../utils/tryCatch";
import { useHousehold, useHouseholdStore } from "../household";

type CalendarLoader = (signal: AbortSignal) => Promise<ICalendar[]>;

// `useResource` needs one stable loader per household; weak keys drop it when the household reloads.
const loaders = new WeakMap<IHouseholdData, CalendarLoader>();

function loaderFor(household: IHouseholdData): CalendarLoader {
  const existing = loaders.get(household);
  if (existing) return existing;
  const load: CalendarLoader = (signal) =>
    CalendarService.list(household.id, signal);
  loaders.set(household, load);
  return load;
}

/** Owns the household's calendars resource and the writes that change it. */
export function useCalendarController() {
  const household = useHousehold();
  if (!household) throw new Error("CalendarProvider needs a loaded household");
  const { invalidate: invalidateHousehold } = useHouseholdStore();
  const { promise, refresh, isRefreshing } = useResource(loaderFor(household));

  const onLoadError = useEffectEvent((error: unknown) => {
    if (error instanceof StaleContextError) invalidateHousehold();
  });

  useEffect(() => {
    promise.catch((error: unknown) => onLoadError(error));
  }, [promise]);

  async function write(work: () => Promise<unknown>): Promise<void> {
    const [, error] = await tryCatch(work);
    if (error instanceof StaleContextError) invalidateHousehold();
    if (error) throw error;
    refresh();
  }

  const id = household.id;
  return {
    promise,
    refresh,
    isRefreshing,
    create: (input: ICalendarInput) =>
      write(() => CalendarService.create(id, input)),
    update: (calendarId: string, input: ICalendarUpdate) =>
      write(() => CalendarService.update(id, calendarId, input)),
    /** Also deletes the calendar's events; views drop them because their calendar is gone. */
    remove: (calendarId: string) =>
      write(() => CalendarService.remove(id, calendarId)),
  };
}

export type CalendarStore = ReturnType<typeof useCalendarController>;
