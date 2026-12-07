import { useEffect, useEffectEvent } from "react";
import type {
  CalendarEventInput,
  CalendarEventOccurrence,
  ICalendarEventRange,
  OccurrenceInput,
} from "../../models";
import { CalendarEventService } from "../../services/calendar";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import { useResource } from "../../utils/resource";
import { tryCatch } from "../../utils/tryCatch";
import { useHousehold, useHouseholdStore } from "../household";

type EventLoader = (signal: AbortSignal) => Promise<CalendarEventOccurrence[]>;

// One stable loader per household and range, so `useResource` can share a request.
const loaders = new WeakMap<IHouseholdData, Map<string, EventLoader>>();

function loaderFor(
  household: IHouseholdData,
  range: ICalendarEventRange,
): EventLoader {
  const key = `${range.from}/${range.to}`;
  const byRange = loaders.get(household) ?? new Map<string, EventLoader>();
  loaders.set(household, byRange);
  const existing = byRange.get(key);
  if (existing) return existing;
  const load: EventLoader = (signal) =>
    CalendarEventService.list(household.id, range, signal);
  byRange.set(key, load);
  return load;
}

/** Owns the occurrences in one range and the event writes, which reload it. Mount keyed by the range. */
export function useCalendarEventsController(range: ICalendarEventRange) {
  const household = useHousehold();
  if (!household)
    throw new Error("CalendarEventsProvider needs a loaded household");
  const { invalidate: invalidateHousehold } = useHouseholdStore();
  const { promise, refresh, isRefreshing } = useResource(
    loaderFor(household, range),
  );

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
    /** The stored series behind an occurrence, starting at its first occurrence. */
    getSeries: (eventId: string) => CalendarEventService.get(id, eventId),
    create: (input: CalendarEventInput) =>
      write(() => CalendarEventService.create(id, input)),
    replace: (eventId: string, input: CalendarEventInput) =>
      write(() => CalendarEventService.replace(id, eventId, input)),
    remove: (eventId: string) =>
      write(() => CalendarEventService.remove(id, eventId)),
    updateOccurrence: (
      eventId: string,
      originalStart: string,
      input: OccurrenceInput,
    ) =>
      write(() =>
        CalendarEventService.updateOccurrence(
          id,
          eventId,
          originalStart,
          input,
        ),
      ),
    cancelOccurrence: (eventId: string, originalStart: string) =>
      write(() =>
        CalendarEventService.cancelOccurrence(id, eventId, originalStart),
      ),
    replaceFollowing: (
      eventId: string,
      originalStart: string,
      input: CalendarEventInput,
    ) =>
      write(() =>
        CalendarEventService.replaceFollowing(
          id,
          eventId,
          originalStart,
          input,
        ),
      ),
    deleteFollowing: (eventId: string, originalStart: string) =>
      write(() =>
        CalendarEventService.deleteFollowing(id, eventId, originalStart),
      ),
  };
}

export type CalendarEventsStore = ReturnType<
  typeof useCalendarEventsController
>;
