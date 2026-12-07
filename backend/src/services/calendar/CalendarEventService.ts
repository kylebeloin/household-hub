import { randomUUID } from "node:crypto";
import { NotFoundError, type DomainError } from "../../errors";
import type {
  CalendarEvent,
  CalendarEventInput,
  CalendarEventOccurrence,
  ICalendarEventRange,
  OccurrenceInput,
} from "../../models/calendar";
import type { ICalendarEventRepository } from "../../repositories/calendar";
import type { Result } from "../../utils/types";
import { InvalidOccurrenceError } from "./errors";
import {
  applyOverride,
  cutBefore,
  expandSeries,
  occurrenceOf,
  recurrenceEnd,
} from "./recurrence";

export class CalendarEventService {
  constructor(private readonly repository: ICalendarEventRepository) {}

  /** Occurrences overlapping the range, with exceptions applied. */
  async list(
    actorId: string,
    range: ICalendarEventRange,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEventOccurrence[], DomainError>> {
    const [series, error] = await this.repository.list(
      actorId,
      range,
      expectedHouseholdId,
    );
    if (error) return [null, error];
    return [
      expandSeries(series, Date.parse(range.from), Date.parse(range.to)),
      null,
    ];
  }

  get(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.get(actorId, id, expectedHouseholdId);
  }

  async create(
    actorId: string,
    input: CalendarEventInput,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>> {
    const [until, invalid] = recurrenceEnd(input);
    if (invalid) return [null, invalid];
    return this.repository.create(
      actorId,
      randomUUID(),
      input,
      until,
      expectedHouseholdId,
    );
  }

  async replace(
    actorId: string,
    id: string,
    input: CalendarEventInput,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>> {
    const [until, invalid] = recurrenceEnd(input);
    if (invalid) return [null, invalid];
    return this.repository.replace(
      actorId,
      id,
      input,
      until,
      expectedHouseholdId,
    );
  }

  delete(actorId: string, id: string, expectedHouseholdId?: string) {
    return this.repository.delete(actorId, id, expectedHouseholdId);
  }

  /** Reads the series and the unmodified occurrence `originalStart` of it. */
  private async occurrence(
    actorId: string,
    id: string,
    originalStart: string,
    expectedHouseholdId?: string,
  ): Promise<
    Result<
      { event: CalendarEvent; occurrence: CalendarEventOccurrence },
      DomainError
    >
  > {
    const [event, error] = await this.repository.get(
      actorId,
      id,
      expectedHouseholdId,
    );
    if (error) return [null, error];
    const occurrence = occurrenceOf(event, originalStart);
    return occurrence
      ? [{ event, occurrence }, null]
      : [null, new NotFoundError()];
  }

  /** Changes only the occurrence `originalStart`. */
  async updateOccurrence(
    actorId: string,
    id: string,
    originalStart: string,
    input: OccurrenceInput,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEventOccurrence, DomainError>> {
    const [found, error] = await this.occurrence(
      actorId,
      id,
      originalStart,
      expectedHouseholdId,
    );
    if (error) return [null, error];
    if (found.event.allDay !== input.allDay) {
      return [null, new InvalidOccurrenceError()];
    }
    const [, failed] = await this.repository.setException(
      actorId,
      id,
      found.event.updatedAt,
      { originalStart, cancelled: false, override: input },
      expectedHouseholdId,
    );
    if (failed) return [null, failed];
    return [applyOverride(found.occurrence, input), null];
  }

  /** Removes only the occurrence `originalStart`. */
  async cancelOccurrence(
    actorId: string,
    id: string,
    originalStart: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    const [found, error] = await this.occurrence(
      actorId,
      id,
      originalStart,
      expectedHouseholdId,
    );
    if (error) return [null, error];
    return this.repository.setException(
      actorId,
      id,
      found.event.updatedAt,
      { originalStart, cancelled: true, override: null },
      expectedHouseholdId,
    );
  }

  /** Ends the series before `originalStart` and continues it as a new series built from `input`. */
  async replaceFollowing(
    actorId: string,
    id: string,
    originalStart: string,
    input: CalendarEventInput,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>> {
    const [found, error] = await this.occurrence(
      actorId,
      id,
      originalStart,
      expectedHouseholdId,
    );
    if (error) return [null, error];
    const cut = cutBefore(found.event, originalStart);
    if (!cut) return this.replace(actorId, id, input, expectedHouseholdId);
    const [until, invalid] = recurrenceEnd(input);
    if (invalid) return [null, invalid];
    return this.repository.split(
      actorId,
      id,
      found.event.updatedAt,
      cut,
      { id: randomUUID(), data: input, recurrenceUntil: until },
      expectedHouseholdId,
    );
  }

  /** Removes the occurrence `originalStart` and every later one. */
  async deleteFollowing(
    actorId: string,
    id: string,
    originalStart: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    const [found, error] = await this.occurrence(
      actorId,
      id,
      originalStart,
      expectedHouseholdId,
    );
    if (error) return [null, error];
    const cut = cutBefore(found.event, originalStart);
    if (!cut) return this.delete(actorId, id, expectedHouseholdId);
    return this.repository.cut(
      actorId,
      id,
      found.event.updatedAt,
      cut,
      expectedHouseholdId,
    );
  }
}
