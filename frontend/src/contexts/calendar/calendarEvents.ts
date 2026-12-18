import type {
  CalendarEventInput,
  CalendarEventOccurrence,
  ICalendarEventRange,
  OccurrenceInput,
} from "../../models";
import {
  CalendarEventService,
  calendarEventRangeKey,
} from "../../services/calendar";
import { defineHouseholdResource } from "../household";

/** The occurrences in one range and the event writes, which reload it. */
export const calendarEvents = defineHouseholdResource({
  name: "events",
  load: (
    household,
    signal,
    range: ICalendarEventRange,
  ): Promise<CalendarEventOccurrence[]> =>
    CalendarEventService.list(household.id, range, signal),
  key: calendarEventRangeKey,
  commands: ({ household, write }) => {
    const id = household.id;
    return {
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
  },
});
