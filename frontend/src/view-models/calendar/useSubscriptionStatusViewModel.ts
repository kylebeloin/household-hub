import { calendarSubscriptions } from "../../contexts/calendar";
import { useResourceStore, useResourceValue } from "../../contexts/household";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";
import { describeSubscription } from "./subscriptionStatus";

/** Sync status and "Sync now" for the subscribed calendar `calendarId`. */
export function useSubscriptionStatusViewModel(calendarId: string) {
  const subscriptions = useResourceValue(calendarSubscriptions);
  const store = useResourceStore(calendarSubscriptions);
  const { isPending, submit, reset } = useSubmission<void>();
  const subscription =
    subscriptions.find((item) => item.calendarId === calendarId) ?? null;

  /** Resolves to an error message, or `null` when it ran or did not run. */
  async function sync(): Promise<string | null> {
    if (!subscription) return null;
    const result = await submit(() => store.sync(subscription.id));
    const error = result?.[1];
    if (!error) return null;
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this calendar was not synced.";
    }
    return "We couldn't sync this calendar. Please try again.";
  }

  return {
    status: describeSubscription(subscription),
    failed: subscription?.lastError != null,
    canSync: subscription !== null,
    syncing: isPending || store.isRefreshing,
    sync,
  };
}
