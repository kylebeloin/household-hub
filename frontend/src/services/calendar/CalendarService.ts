import { z } from "zod";
import {
  calendarSchema,
  type ICalendar,
  type ICalendarInput,
  type ICalendarUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson, validate } from "../../utils/validation";
import { householdRequest } from "../household";
import { cache, cached, clearsOfflineCache } from "../offline";

const calendarListSchema = z.array(calendarSchema);
const calendarListInputSchema = z.tuple([
  z.string(),
  z.instanceof(AbortSignal).optional(),
]);

@cache("calendars")
class CalendarService {
  /** The household's calendars, oldest first; the first read creates a default one. */
  @cached({ key: (householdId: string) => householdId })
  @validate([calendarListInputSchema, calendarListSchema])
  async list(householdId: string, signal?: AbortSignal): Promise<ICalendar[]> {
    const response = await householdRequest(
      "/api/calendars",
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return response.json();
  }

  @clearsOfflineCache
  async create(householdId: string, input: ICalendarInput): Promise<ICalendar> {
    return readJson(
      await householdRequest(
        "/api/calendars",
        HttpStatus.Created,
        householdId,
        { method: "POST", body: JSON.stringify(input) },
      ),
      calendarSchema,
    );
  }

  @clearsOfflineCache
  async update(
    householdId: string,
    id: string,
    input: ICalendarUpdate,
  ): Promise<ICalendar> {
    return readJson(
      await householdRequest(
        `/api/calendars/${encodeURIComponent(id)}`,
        HttpStatus.Ok,
        householdId,
        { method: "PATCH", body: JSON.stringify(input) },
      ),
      calendarSchema,
    );
  }

  /** Deletes the calendar and all of its events. */
  @clearsOfflineCache
  async remove(householdId: string, id: string): Promise<void> {
    await householdRequest(
      `/api/calendars/${encodeURIComponent(id)}`,
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }
}

export const calendarService = new CalendarService();
