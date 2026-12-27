import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import type { z } from "zod";
import {
  FeedError,
  feedUrl,
  type ICalendarFeedReader,
  type IImportedEvent,
} from "../../calendar";
import type { SecretBox } from "../../crypto";
import { NotFoundError, type DomainError } from "../../errors";
import {
  LogScope,
  roundMs,
  sanitizeString,
  silentLogger,
  type ILogger,
  type LogFields,
} from "../../logging";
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

/** What started a feed read, recorded as `feed.trigger`. */
const FeedTrigger = {
  subscribe: "subscribe",
  manual: "manual",
  scheduled: "scheduled",
} as const;

type FeedTrigger = (typeof FeedTrigger)[keyof typeof FeedTrigger];

/** How a feed read ended, recorded as `feed.outcome`. */
const FeedOutcome = {
  ok: "ok",
  /** The feed answered badly; the reason is shown to the household. */
  unavailable: "unavailable",
  /** The sealed address no longer opens (the credentials key changed). */
  unreadableAddress: "unreadable_address",
  /** Not a FeedError: a bug or an unexpected network failure. */
  failed: "failed",
} as const;

type FeedOutcome = (typeof FeedOutcome)[keyof typeof FeedOutcome];

/** The stack without its first line, which repeats the message and may name the host. */
function framesOnly(error: Error): LogFields {
  const frames = error.stack?.split("\n").slice(1).join("\n");
  const code = (error as { code?: unknown }).code;
  return {
    "error.type": error.name,
    ...(typeof code === "string" && { "error.code": code }),
    ...(frames && { "exception.stacktrace": sanitizeString(frames, 4000) }),
  };
}

export class CalendarSubscriptionService {
  constructor(
    private readonly repository: ICalendarSubscriptionRepository,
    private readonly reader: ICalendarFeedReader,
    private readonly secrets: SecretBox,
    private readonly logger: ILogger = silentLogger,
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
    const id = randomUUID();
    const [events, unavailable] = await this.read(address, zone, {
      "feed.subscription_id": id,
      "feed.trigger": FeedTrigger.subscribe,
    });
    if (unavailable) return [null, unavailable];
    return this.repository.create(
      actorId,
      {
        id,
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
    const saved = await this.syncFeed(feed, FeedTrigger.manual);
    return saved ? [saved, null] : [null, new NotFoundError()];
  }

  /** Syncs every subscription in turn; one failing feed does not stop the others. */
  async syncAll(): Promise<void> {
    const feeds = await this.repository.allFeeds();
    let failed = 0;
    for (const feed of feeds) {
      const saved = await this.syncFeed(feed, FeedTrigger.scheduled);
      if (saved?.lastError) failed += 1;
    }
    LogScope.annotate({
      "feed.count": feeds.length,
      "feed.failed_count": failed,
    });
  }

  private async syncFeed(
    feed: ISubscriptionFeed,
    trigger: FeedTrigger,
  ): Promise<ICalendarSubscription | null> {
    const context = {
      "feed.subscription_id": feed.id,
      "feed.trigger": trigger,
    };
    const [address, sealed] = tryCatch(
      () => new URL(this.secrets.open(feed.encryptedUrl)),
    );
    if (sealed) {
      this.logger.warn("feed.sync", {
        ...context,
        "feed.outcome": FeedOutcome.unreadableAddress,
        "error.type": sealed.name,
      });
      return this.repository.saveFailure(feed.id, unreadableAddress);
    }
    const [events, unavailable] = await this.read(
      address,
      feed.timezone,
      context,
    );
    return unavailable
      ? this.repository.saveFailure(feed.id, unavailable.message)
      : this.repository.saveEvents(feed.id, events);
  }

  /**
   * Reads a feed and writes its `feed.sync` event. The address is a secret:
   * never log it, its host, the feed body or an unexpected error's message.
   */
  private async read(
    address: URL,
    zone: string,
    context: LogFields,
  ): Promise<Result<IImportedEvent[], FeedUnavailableError>> {
    const started = performance.now();
    const now = this.now().getTime();
    const range = {
      from: new Date(now - importWindow.pastMs),
      to: new Date(now + importWindow.futureMs),
    };
    const [events, error] = await tryCatch(() =>
      this.reader.read(address, range, zone),
    );
    const log = (outcome: FeedOutcome, fields: LogFields) => {
      const event = {
        ...context,
        "feed.outcome": outcome,
        duration_ms: roundMs(performance.now() - started),
        ...fields,
      };
      if (outcome === FeedOutcome.ok) this.logger.info("feed.sync", event);
      else if (outcome === FeedOutcome.failed)
        this.logger.error("feed.sync", event);
      else this.logger.warn("feed.sync", event);
    };
    if (!error) {
      log(FeedOutcome.ok, { "feed.event_count": events.length });
      return [events, null];
    }
    if (error instanceof FeedError) {
      log(FeedOutcome.unavailable, {
        "feed.error_kind": error.kind,
        ...(error.status && { "feed.http_status": error.status }),
      });
      return [null, new FeedUnavailableError(error.message)];
    }
    log(FeedOutcome.failed, framesOnly(error));
    return [null, new FeedUnavailableError("The calendar could not be read.")];
  }
}
