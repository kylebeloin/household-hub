import { randomUUID } from "node:crypto";
import type { z } from "zod";
import {
  FeedError,
  feedUrl,
  type ICalendarFeedReader,
  type IImportedEvent,
} from "../../calendar";
import type { SecretBox } from "../../crypto";
import { NotFoundError, type DomainError } from "../../errors";
import type { ICalendar, ICalendarSubscription } from "../../models/calendar";
import type {
  ICalendarSubscriptionRepository,
  ISubscriptionFeed,
} from "../../repositories/calendar";
import { tryCatch } from "../../utils/tryCatch";
import type { Result } from "../../utils/types";
import { FeedUnavailableError } from "./errors";
import {
  calendarSubscriptionInputSchema,
  calendarSubscriptionUpdateSchema,
} from "./subscriptionSchemas";

const day = 24 * 60 * 60_000;
/** Imported occurrences span this window around now; older and later ones are not kept. */
const importWindow = { pastMs: 30 * day, futureMs: 365 * day } as const;
const unreadableAddress =
  "The saved address can no longer be read. Remove this calendar and subscribe again.";

export class CalendarSubscriptionService {
  constructor(
    private readonly repository: ICalendarSubscriptionRepository,
    private readonly reader: ICalendarFeedReader,
    private readonly secrets: SecretBox,
    private readonly now: () => Date = () => new Date(),
  ) {}

  list(actorId: string, expectedHouseholdId?: string) {
    return this.repository.list(actorId, expectedHouseholdId);
  }

  /** Reads the feed first, so an address that does not work is never saved. */
  async create(
    actorId: string,
    input: z.input<typeof calendarSubscriptionInputSchema>,
    expectedHouseholdId?: string,
  ): Promise<
    Result<
      { calendar: ICalendar; subscription: ICalendarSubscription },
      DomainError
    >
  > {
    const { name, color, url, attendeeUserIds } =
      calendarSubscriptionInputSchema.parse(input);
    const address = feedUrl(url);
    if (!address) throw new Error("The schema accepted an invalid feed URL");
    const [zone, denied] = await this.repository.householdZone(
      actorId,
      expectedHouseholdId,
    );
    if (denied) return [null, denied];
    const [events, unavailable] = await this.read(address, zone);
    if (unavailable) return [null, unavailable];
    return this.repository.create(
      actorId,
      {
        id: randomUUID(),
        calendarId: randomUUID(),
        name,
        color,
        encryptedUrl: this.secrets.seal(address.href),
        attendeeUserIds: attendeeUserIds ?? [actorId],
        events,
      },
      expectedHouseholdId,
    );
  }

  setAttendees(
    actorId: string,
    id: string,
    input: z.input<typeof calendarSubscriptionUpdateSchema>,
    expectedHouseholdId?: string,
  ) {
    const { attendeeUserIds } = calendarSubscriptionUpdateSchema.parse(input);
    return this.repository.setAttendees(
      actorId,
      id,
      attendeeUserIds,
      expectedHouseholdId,
    );
  }

  /** Reads the feed now; a failure is recorded on the subscription, not returned as an error. */
  async sync(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendarSubscription, DomainError>> {
    const [feed, denied] = await this.repository.feed(
      actorId,
      id,
      expectedHouseholdId,
    );
    if (denied) return [null, denied];
    const saved = await this.syncFeed(feed);
    return saved ? [saved, null] : [null, new NotFoundError()];
  }

  /** Syncs every subscription in turn; one failing feed does not stop the others. */
  async syncAll(): Promise<void> {
    for (const feed of await this.repository.allFeeds()) {
      await this.syncFeed(feed);
    }
  }

  private async syncFeed(
    feed: ISubscriptionFeed,
  ): Promise<ICalendarSubscription | null> {
    const [address, sealed] = tryCatch(
      () => new URL(this.secrets.open(feed.encryptedUrl)),
    );
    if (sealed) return this.repository.saveFailure(feed.id, unreadableAddress);
    const [events, unavailable] = await this.read(address, feed.timezone);
    return unavailable
      ? this.repository.saveFailure(feed.id, unavailable.message)
      : this.repository.saveEvents(feed.id, events);
  }

  private async read(
    address: URL,
    zone: string,
  ): Promise<Result<IImportedEvent[], FeedUnavailableError>> {
    const now = this.now().getTime();
    const range = {
      from: new Date(now - importWindow.pastMs),
      to: new Date(now + importWindow.futureMs),
    };
    const [events, error] = await tryCatch(() =>
      this.reader.read(address, range, zone),
    );
    if (!error) return [events, null];
    if (error instanceof FeedError) {
      return [null, new FeedUnavailableError(error.message)];
    }
    // The address is a secret, so only the error's kind is logged.
    console.error(`Calendar feed failed unexpectedly: ${error.name}`);
    return [null, new FeedUnavailableError("The calendar could not be read.")];
  }
}
