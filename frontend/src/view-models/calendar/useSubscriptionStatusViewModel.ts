import { calendarSubscriptions } from "../../contexts/calendar";
import {
  useCurrentHousehold,
  useResourceStore,
  useResourceValue,
} from "../../contexts/household";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";
import { describeSubscription } from "./subscriptionStatus";

/** Sync status, "Sync now" and who the subscribed calendar `calendarId` is for. */
export function useSubscriptionStatusViewModel(calendarId: string) {
  const { members } = useCurrentHousehold();
  const subscriptions = useResourceValue(calendarSubscriptions);
  const store = useResourceStore(calendarSubscriptions);
  const { isPending, submit, reset } = useSubmission<void>();
  const subscription =
    subscriptions.find((item) => item.calendarId === calendarId) ?? null;
  const attendeeUserIds = subscription?.attendeeUserIds ?? [];

  /** Resolves to an error message, or `null` when it ran or did not run. */
  async function act(
    work: (subscriptionId: string) => Promise<void>,
    failure: string,
  ): Promise<string | null> {
    if (!subscription) return null;
    const result = await submit(() => work(subscription.id));
    const error = result?.[1];
    if (!error) return null;
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this calendar was not changed.";
    }
    return failure;
  }

  return {
    status: describeSubscription(subscription),
    failed: subscription?.lastError != null,
    canSync: subscription !== null,
    /** This calendar is being synced or changed. */
    updating: isPending,
    busy: isPending || store.isRefreshing,
    members,
    isAttending: (memberId: string) => attendeeUserIds.includes(memberId),
    sync: () =>
      act(store.sync, "We couldn't sync this calendar. Please try again."),
    setAttending: (memberId: string, attending: boolean) =>
      act(
        (id) =>
          store.setAttendees(
            id,
            attending
              ? [...attendeeUserIds, memberId]
              : attendeeUserIds.filter((userId) => userId !== memberId),
          ),
        "We couldn't change who this calendar is for. Please try again.",
      ),
  };
}
