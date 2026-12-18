import { z } from "zod";
import {
  calendarEventOccurrenceSchema,
  calendarEventSchema,
  type CalendarEvent,
  type CalendarEventInput,
  type CalendarEventOccurrence,
  type ICalendarEventRange,
  type OccurrenceInput,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson, validate } from "../../utils/validation";
import { householdRequest } from "../household";
import { cache, cached, invalidatesOfflineReads } from "../offline";
import { calendarEventRangeKey } from "./calendarEventRangeKey";

const occurrenceListSchema = z.array(calendarEventOccurrenceSchema);
const eventRangeSchema = z.object({
  from: z.string(),
  to: z.string(),
  calendarIds: z.array(z.string()).optional(),
}) satisfies z.ZodType<ICalendarEventRange>;
const eventListInputSchema = z.tuple([
  z.string(),
  eventRangeSchema,
  z.instanceof(AbortSignal).optional(),
]);

function eventPath(id: string, ...rest: string[]): string {
  return `/api/events/${[id, ...rest].map(encodeURIComponent).join("/")}`;
}

@cache("calendar-events")
class CalendarEventService {
  /** Occurrences overlapping the range, with exceptions applied, in start order. */
  @cached({
    key: (householdId: string, range: ICalendarEventRange) =>
      `${householdId}/${calendarEventRangeKey(range)}`,
  })
  @validate([eventListInputSchema, occurrenceListSchema])
  async list(
    householdId: string,
    range: ICalendarEventRange,
    signal?: AbortSignal,
  ): Promise<CalendarEventOccurrence[]> {
    const query = new URLSearchParams({ from: range.from, to: range.to });
    if (range.calendarIds?.length)
      query.set("calendarIds", range.calendarIds.join(","));
    const response = await householdRequest(
      `/api/events?${query}`,
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return response.json();
  }

  /** The stored series, starting at its first occurrence. */
  async get(householdId: string, id: string): Promise<CalendarEvent> {
    return readJson(
      await householdRequest(eventPath(id), HttpStatus.Ok, householdId),
      calendarEventSchema,
    );
  }

  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  async create(
    householdId: string,
    input: CalendarEventInput,
  ): Promise<CalendarEvent> {
    return readJson(
      await householdRequest("/api/events", HttpStatus.Created, householdId, {
        method: "POST",
        body: JSON.stringify(input),
      }),
      calendarEventSchema,
    );
  }

  /** Replaces the whole event or series. */
  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  async replace(
    householdId: string,
    id: string,
    input: CalendarEventInput,
  ): Promise<CalendarEvent> {
    return readJson(
      await householdRequest(eventPath(id), HttpStatus.Ok, householdId, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
      calendarEventSchema,
    );
  }

  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  async remove(householdId: string, id: string): Promise<void> {
    await householdRequest(eventPath(id), HttpStatus.NoContent, householdId, {
      method: "DELETE",
    });
  }

  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  async updateOccurrence(
    householdId: string,
    id: string,
    originalStart: string,
    input: OccurrenceInput,
  ): Promise<CalendarEventOccurrence> {
    return readJson(
      await householdRequest(
        eventPath(id, "occurrences", originalStart),
        HttpStatus.Ok,
        householdId,
        { method: "PUT", body: JSON.stringify(input) },
      ),
      calendarEventOccurrenceSchema,
    );
  }

  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  async cancelOccurrence(
    householdId: string,
    id: string,
    originalStart: string,
  ): Promise<void> {
    await householdRequest(
      eventPath(id, "occurrences", originalStart),
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }

  /** Ends the series before `originalStart` and starts `input` as a new series from there. */
  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  async replaceFollowing(
    householdId: string,
    id: string,
    originalStart: string,
    input: CalendarEventInput,
  ): Promise<CalendarEvent> {
    return readJson(
      await householdRequest(
        eventPath(id, "following", originalStart),
        HttpStatus.Ok,
        householdId,
        { method: "PUT", body: JSON.stringify(input) },
      ),
      calendarEventSchema,
    );
  }

  @invalidatesOfflineReads((householdId: string) => [
    { resource: "calendar-events:list", keyPrefix: `${householdId}/` },
  ])
  async deleteFollowing(
    householdId: string,
    id: string,
    originalStart: string,
  ): Promise<void> {
    await householdRequest(
      eventPath(id, "following", originalStart),
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }
}

export const calendarEventService = new CalendarEventService();
