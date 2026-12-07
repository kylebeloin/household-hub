import type { DomainError } from "../../errors";
import type {
  ICalendar,
  ICalendarInput,
  ICalendarUpdate,
} from "../../models/calendar";
import type { Result } from "../../utils/types";

export interface ICalendarRepository {
  /** The household's calendars, oldest first; creates the default one if there are none. */
  list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendar[], DomainError>>;
  create(
    actorId: string,
    id: string,
    data: ICalendarInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendar, DomainError>>;
  update(
    actorId: string,
    id: string,
    data: ICalendarUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendar, DomainError>>;
  /** Deletes the calendar and its events. */
  delete(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>>;
}
