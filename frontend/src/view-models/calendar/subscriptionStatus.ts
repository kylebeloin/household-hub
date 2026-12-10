import type { ICalendarSubscription } from "../../models";

const syncedAt = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

/** One line about a subscription's last sync, for its calendar's settings. */
export function describeSubscription(
  subscription: ICalendarSubscription | null,
): string {
  if (!subscription) return "Subscribed calendar";
  if (subscription.lastError) {
    return `Last sync failed: ${subscription.lastError}`;
  }
  return subscription.lastSyncedAt
    ? `Synced ${syncedAt.format(new Date(subscription.lastSyncedAt))}`
    : "Not synced yet";
}
