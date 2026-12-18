import { z } from "zod";
import {
  calendarSchema,
  calendarSubscriptionSchema,
  type ICalendar,
  type ICalendarSubscription,
  type ICalendarSubscriptionInput,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson, zodValidate } from "../../utils/validation";
import { householdRequest } from "../household";
import { invalidatesOfflineReads } from "../offline";
import { FeedUnavailableError } from "./errors";

const subscriptionListSchema = z.array(calendarSubscriptionSchema);
const createdSchema = z.object({
  calendar: calendarSchema,
  subscription: calendarSubscriptionSchema,
});
const feedUnavailableSchema = z.object({
  error: z.string(),
  code: z.literal("FEED_UNAVAILABLE"),
});
const CREATE_STATUS_CODES = [
  HttpStatus.Created,
  HttpStatus.UnprocessableEntity,
] as const;

export class CalendarSubscriptionService {
  static async list(
    householdId: string,
    signal?: AbortSignal,
  ): Promise<ICalendarSubscription[]> {
    return readJson(
      await householdRequest(
        "/api/calendar-subscriptions",
        HttpStatus.Ok,
        householdId,
        { signal },
      ),
      subscriptionListSchema,
    );
  }

  /** Reads the feed and creates a read-only calendar from it; throws `FeedUnavailableError` when it cannot be read. */
  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendars:list", keyPrefix: householdId },
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  static async create(
    householdId: string,
    input: ICalendarSubscriptionInput,
  ): Promise<{ calendar: ICalendar; subscription: ICalendarSubscription }> {
    const response = await householdRequest(
      "/api/calendar-subscriptions",
      CREATE_STATUS_CODES,
      householdId,
      { method: "POST", body: JSON.stringify(input) },
    );
    if (response.status === HttpStatus.UnprocessableEntity) {
      const body: unknown = await response.json().catch(() => null);
      const [unavailable] = zodValidate(body, feedUnavailableSchema);
      if (unavailable) throw new FeedUnavailableError(unavailable.error);
      throw new Error("POST /api/calendar-subscriptions failed");
    }
    return readJson(response, createdSchema);
  }

  /** Reads the feed now; a failure is reported in `lastError`, not thrown. */
  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  static async sync(
    householdId: string,
    id: string,
  ): Promise<ICalendarSubscription> {
    return readJson(
      await householdRequest(
        `/api/calendar-subscriptions/${encodeURIComponent(id)}/sync`,
        HttpStatus.Ok,
        householdId,
        { method: "POST" },
      ),
      calendarSubscriptionSchema,
    );
  }

  /** Sets who the calendar is for; the server applies it to every imported event. */
  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  static async setAttendees(
    householdId: string,
    id: string,
    attendeeUserIds: string[],
  ): Promise<ICalendarSubscription> {
    return readJson(
      await householdRequest(
        `/api/calendar-subscriptions/${encodeURIComponent(id)}`,
        HttpStatus.Ok,
        householdId,
        { method: "PATCH", body: JSON.stringify({ attendeeUserIds }) },
      ),
      calendarSubscriptionSchema,
    );
  }
}
