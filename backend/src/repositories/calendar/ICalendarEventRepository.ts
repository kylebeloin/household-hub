import type { DomainError } from "../../errors";
import type {
  CalendarEvent,
  CalendarEventInput,
  ICalendarEventException,
  ICalendarEventRange,
  ICalendarEventSeries,
} from "../../models/calendar";
import type { Result } from "../../utils/types";
import type { ICalendarEventCut } from "./ICalendarEventCut";
import type { INewCalendarEventSeries } from "./INewCalendarEventSeries";

export interface ICalendarEventRepository {
  /** Events and series that may have occurrences in the range, with their exceptions. */
  list(
    actorId: string,
    range: ICalendarEventRange,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendarEventSeries[], DomainError>>;
  get(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>>;
  create(
    actorId: string,
    id: string,
    data: CalendarEventInput,
    recurrenceUntil: string | null,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>>;
  /** Replaces every field, including the attendee set; a schedule change discards exceptions. */
  replace(
    actorId: string,
    id: string,
    data: CalendarEventInput,
    recurrenceUntil: string | null,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>>;
  delete(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  /** Cancels or overrides one occurrence if the event is still at `expectedUpdatedAt`. */
  setException(
    actorId: string,
    id: string,
    expectedUpdatedAt: string,
    exception: ICalendarEventException,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  /** Ends the series early if it is still at `expectedUpdatedAt`. */
  cut(
    actorId: string,
    id: string,
    expectedUpdatedAt: string,
    cut: ICalendarEventCut,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
  /** Ends the series early and starts `next` in its place, atomically. */
  split(
    actorId: string,
    id: string,
    expectedUpdatedAt: string,
    cut: ICalendarEventCut,
    next: INewCalendarEventSeries,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>>;
}
