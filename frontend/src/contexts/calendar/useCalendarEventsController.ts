import type {
  CalendarEventInput,
  ICalendarEventRange,
  OccurrenceInput,
} from "../../models";
import { CalendarEventService } from "../../services/calendar";
import { useHouseholdResource } from "../household";

/** Owns the occurrences in one range and the event writes, which reload it. Mount keyed by the range. */
export function useCalendarEventsController(range: ICalendarEventRange) {
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource(
      "events",
      (current, signal) => CalendarEventService.list(current.id, range, signal),
      `${range.from}/${range.to}`,
    );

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
