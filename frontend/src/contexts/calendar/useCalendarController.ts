import { useEffect, useEffectEvent } from "react";
import type { ICalendar } from "../../models";
import { CalendarService } from "../../services/calendar";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import { useResource } from "../../utils/resource";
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

/** Owns the household's calendars resource. */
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

  return { promise, refresh, isRefreshing };
}

export type CalendarStore = ReturnType<typeof useCalendarController>;
