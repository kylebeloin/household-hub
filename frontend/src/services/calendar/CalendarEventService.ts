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
import { readJson } from "../../utils/validation";
import { householdRequest } from "../household";

const occurrenceListSchema = z.array(calendarEventOccurrenceSchema);

function eventPath(id: string, ...rest: string[]): string {
  return `/api/events/${[id, ...rest].map(encodeURIComponent).join("/")}`;
}

export class CalendarEventService {
  /** Occurrences overlapping the range, with exceptions applied, in start order. */
  static async list(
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
    return readJson(response, occurrenceListSchema);
  }

  /** The stored series, starting at its first occurrence. */
  static async get(householdId: string, id: string): Promise<CalendarEvent> {
    return readJson(
      await householdRequest(eventPath(id), HttpStatus.Ok, householdId),
      calendarEventSchema,
    );
  }

  static async create(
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
  static async replace(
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

  static async remove(householdId: string, id: string): Promise<void> {
    await householdRequest(eventPath(id), HttpStatus.NoContent, householdId, {
      method: "DELETE",
    });
  }

  static async updateOccurrence(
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

  static async cancelOccurrence(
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
  static async replaceFollowing(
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

  static async deleteFollowing(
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
