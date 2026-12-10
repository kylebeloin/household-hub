import { z } from "zod";
import type { IJobHandler } from "../job";
import type { CalendarSubscriptionService } from "./CalendarSubscriptionService";

/** Refreshes every subscribed calendar; feed failures are recorded on each subscription. */
export class SyncCalendarSubscriptionsHandler implements IJobHandler {
  readonly kind = "calendar.subscriptions.sync";
  readonly payload = z.object({});

  constructor(
    private readonly subscriptions: Pick<
      CalendarSubscriptionService,
      "syncAll"
    >,
  ) {}

  run(): Promise<void> {
    return this.subscriptions.syncAll();
  }
}
