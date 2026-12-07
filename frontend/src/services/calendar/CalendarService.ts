import { z } from "zod";
import {
  calendarSchema,
  type ICalendar,
  type ICalendarInput,
  type ICalendarUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson } from "../../utils/validation";
import { householdRequest } from "../household";

const calendarListSchema = z.array(calendarSchema);

export class CalendarService {
  /** The household's calendars, oldest first; the first read creates a default one. */
  static async list(
    householdId: string,
    signal?: AbortSignal,
  ): Promise<ICalendar[]> {
    const response = await householdRequest(
      "/api/calendars",
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, calendarListSchema);
  }

  static async create(
    householdId: string,
    input: ICalendarInput,
  ): Promise<ICalendar> {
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

  static async update(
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
  static async remove(householdId: string, id: string): Promise<void> {
    await householdRequest(
      `/api/calendars/${encodeURIComponent(id)}`,
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }
}
