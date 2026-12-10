import { calendars, calendarSubscriptions } from "../../contexts/calendar";
import {
  useCurrentHousehold,
  useResourceStore,
} from "../../contexts/household";
import { useSignedInUser } from "../../contexts/user";
import type { ICalendarSubscriptionInput } from "../../models";
import { FeedUnavailableError } from "../../services/calendar";
import { tryCatch } from "../../utils/tryCatch";

/** Subscribing to an iCalendar feed, which adds a read-only calendar. */
export function useSubscribeCalendarViewModel() {
  const { members } = useCurrentHousehold();
  const user = useSignedInUser();
  const calendarStore = useResourceStore(calendars);
  const subscriptionStore = useResourceStore(calendarSubscriptions);

  /**
   * Resolves to why the feed could not be read, or `null` once subscribed.
   * Other failures throw, so a form shows its usual failure or stale message.
   */
  async function subscribe(
    input: ICalendarSubscriptionInput,
  ): Promise<string | null> {
    const [, error] = await tryCatch(() => calendarStore.subscribe(input));
    if (!error) {
      subscriptionStore.refresh();
      return null;
    }
    if (error instanceof FeedUnavailableError) return error.message;
    throw error;
  }

  return {
    members,
    /** A subscribed calendar is usually the subscriber's own, such as their work calendar. */
    defaultAttendeeUserIds: [user.id],
    subscribe,
  };
}
