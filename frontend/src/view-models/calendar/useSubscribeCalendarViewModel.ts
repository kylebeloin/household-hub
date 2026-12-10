import { calendars, calendarSubscriptions } from "../../contexts/calendar";
import { useResourceStore } from "../../contexts/household";
import type { ICalendarSubscriptionInput } from "../../models";
import { FeedUnavailableError } from "../../services/calendar";
import { tryCatch } from "../../utils/tryCatch";

/** Subscribing to an iCalendar feed, which adds a read-only calendar. */
export function useSubscribeCalendarViewModel() {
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

  return { subscribe };
}
