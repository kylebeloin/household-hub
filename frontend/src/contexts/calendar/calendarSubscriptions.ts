import type { ICalendarSubscription } from "../../models";
import { CalendarSubscriptionService } from "../../services/calendar";
import { defineHouseholdResource } from "../household";

/** Sync status of the household's subscribed calendars. Subscribing is a `calendars` command, since it adds a calendar. */
export const calendarSubscriptions = defineHouseholdResource({
  name: "calendarSubscriptions",
  load: (household, signal): Promise<ICalendarSubscription[]> =>
    CalendarSubscriptionService.list(household.id, signal),
  commands: ({ household, write }) => ({
    /** Reads the feed now; a failed read shows in the subscription's `lastError`. */
    sync: (subscriptionId: string) =>
      write(() =>
        CalendarSubscriptionService.sync(household.id, subscriptionId),
      ),
    /** Imported events pick up the new attendees the next time the calendar's events load. */
    setAttendees: (subscriptionId: string, attendeeUserIds: string[]) =>
      write(() =>
        CalendarSubscriptionService.setAttendees(
          household.id,
          subscriptionId,
          attendeeUserIds,
        ),
      ),
  }),
});
