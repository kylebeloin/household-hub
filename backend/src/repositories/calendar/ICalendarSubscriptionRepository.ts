import type { IImportedEvent } from "../../calendar";
import type { DomainError } from "../../errors";
import type { ICalendar, ICalendarSubscription } from "../../models/calendar";
import type { Result } from "../../utils/types";

export interface INewCalendarSubscription {
  id: string;
  calendarId: string;
  name: string;
  color: string;
  encryptedUrl: Buffer;
  attendeeUserIds: readonly string[];
  events: readonly IImportedEvent[];
}

/** What a sync needs: the sealed feed address and the zone for floating times. */
export interface ISubscriptionFeed {
  id: string;
  encryptedUrl: Buffer;
  timezone: string;
}

export interface ICalendarSubscriptionRepository {
  /** The actor's household zone, for reading a feed before it is saved. */
  householdZone(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<string, DomainError>>;
  list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendarSubscription[], DomainError>>;
  /** Creates a read-only calendar owned by the actor, its subscription and its first events. */
  create(
    actorId: string,
    data: INewCalendarSubscription,
    expectedHouseholdId?: string,
  ): Promise<
    Result<
      { calendar: ICalendar; subscription: ICalendarSubscription },
      DomainError
    >
  >;
  feed(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ISubscriptionFeed, DomainError>>;
  /** Sets who the calendar is for and applies it to every imported event. */
  setAttendees(
    actorId: string,
    id: string,
    attendeeUserIds: readonly string[],
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendarSubscription, DomainError>>;
  /** Every subscription, for the background sync; no actor. */
  allFeeds(): Promise<ISubscriptionFeed[]>;
  /** Replaces the calendar's events with `events`; `null` when the subscription is gone. */
  saveEvents(
    id: string,
    events: readonly IImportedEvent[],
  ): Promise<ICalendarSubscription | null>;
  saveFailure(id: string, error: string): Promise<ICalendarSubscription | null>;
}
