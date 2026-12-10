import type {
  ICalendar,
  ICalendarInput,
  ICalendarSubscriptionInput,
  ICalendarUpdate,
} from "../../models";
import {
  CalendarService,
  CalendarSubscriptionService,
} from "../../services/calendar";
import { defineHouseholdResource } from "../household";

/** The household's calendars and the writes that change them. */
export const calendars = defineHouseholdResource({
  name: "calendars",
  load: (household, signal): Promise<ICalendar[]> =>
    CalendarService.list(household.id, signal),
  commands: ({ household, write }) => ({
    create: (input: ICalendarInput) =>
      write(() => CalendarService.create(household.id, input)),
    /** Adds a read-only calendar mirrored from a feed; throws `FeedUnavailableError` when the feed cannot be read. */
    subscribe: (input: ICalendarSubscriptionInput) =>
      write(() => CalendarSubscriptionService.create(household.id, input)),
    update: (calendarId: string, input: ICalendarUpdate) =>
      write(() => CalendarService.update(household.id, calendarId, input)),
    /** Also deletes the calendar's events; views drop them because their calendar is gone. */
    remove: (calendarId: string) =>
      write(() => CalendarService.remove(household.id, calendarId)),
  }),
});
