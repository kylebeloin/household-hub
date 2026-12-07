import type { PoolClient } from "pg";
import { NotFoundError, type DomainError } from "../../errors";
import type {
  CalendarEvent,
  CalendarEventInput,
  ICalendarEventException,
  ICalendarEventRange,
  ICalendarEventSeries,
  OccurrenceInput,
} from "../../models/calendar";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import { calendarEvent, calendarEventSql } from "./calendarSql";
import {
  EventChangedError,
  InvalidAttendeeError,
  InvalidCalendarError,
  ReadOnlyCalendarError,
} from "./errors";
import type { ICalendarEventCut } from "./ICalendarEventCut";
import type { ICalendarEventRepository } from "./ICalendarEventRepository";
import type { ICalendarEventRow } from "./ICalendarEventRow";
import type { INewCalendarEventSeries } from "./INewCalendarEventSeries";

interface IExceptionRow {
  event_id: string;
  original_start: string;
  cancelled: boolean;
  override: OccurrenceInput | null;
}

/** Checks the target calendar and attendees before an event is written. */
async function validateInput(
  client: PoolClient,
  householdId: string | null,
  data: CalendarEventInput,
): Promise<DomainError | null> {
  const target = await client.query<{ read_only: boolean }>(
    calendarEventSql.lockCalendar,
    [data.calendarId, householdId],
  );
  if (!target.rows[0]) return new InvalidCalendarError();
  if (target.rows[0].read_only) return new ReadOnlyCalendarError();
  const attendees = data.attendeeUserIds ?? [];
  if (!attendees.length) return null;
  const members = await client.query(calendarEventSql.attendees, [
    attendees,
    householdId,
  ]);
  return members.rowCount === attendees.length
    ? null
    : new InvalidAttendeeError();
}

/** `$2`-`$12` of `create` and `replace`. */
function eventParams(
  data: CalendarEventInput,
  recurrenceUntil: string | null,
): unknown[] {
  return [
    data.calendarId,
    data.title,
    data.location ?? null,
    data.allDay,
    data.allDay ? null : data.startsAt,
    data.allDay ? null : data.endsAt,
    data.allDay ? data.startDate : null,
    data.allDay ? data.endDate : null,
    data.timezone ?? null,
    data.rrule ?? null,
    recurrenceUntil,
  ];
}

async function setAttendees(
  client: PoolClient,
  id: string,
  attendeeUserIds: string[] = [],
): Promise<void> {
  await client.query(calendarEventSql.clearAttendees, [id]);
  if (attendeeUserIds.length)
    await client.query(calendarEventSql.addAttendees, [id, attendeeUserIds]);
}

async function readEvent(
  client: PoolClient,
  id: string,
  householdId: string | null,
): Promise<Result<CalendarEvent, DomainError>> {
  const result = await client.query<ICalendarEventRow>(calendarEventSql.get, [
    id,
    householdId,
  ]);
  return result.rows[0]
    ? [calendarEvent(result.rows[0]), null]
    : [null, new NotFoundError()];
}

async function insertEvent(
  client: PoolClient,
  actorId: string,
  householdId: string | null,
  series: INewCalendarEventSeries,
): Promise<Result<CalendarEvent, DomainError>> {
  const invalid = await validateInput(client, householdId, series.data);
  if (invalid) return [null, invalid];
  await client.query(calendarEventSql.create, [
    series.id,
    ...eventParams(series.data, series.recurrenceUntil),
    householdId,
    actorId,
  ]);
  await setAttendees(client, series.id, series.data.attendeeUserIds);
  return readEvent(client, series.id, householdId);
}

/** Locks an existing event for writing; fails if it is missing, read-only or no longer at `expectedUpdatedAt`. */
async function lockEvent(
  client: PoolClient,
  id: string,
  householdId: string | null,
  expectedUpdatedAt?: string,
): Promise<DomainError | null> {
  const existing = await client.query<{ read_only: boolean; updated_at: Date }>(
    calendarEventSql.lockEvent,
    [id, householdId],
  );
  const row = existing.rows[0];
  if (!row) return new NotFoundError();
  if (row.read_only) return new ReadOnlyCalendarError();
  if (
    expectedUpdatedAt !== undefined &&
    row.updated_at.toISOString() !== expectedUpdatedAt
  ) {
    return new EventChangedError();
  }
  return null;
}

async function applyCut(
  client: PoolClient,
  id: string,
  cut: ICalendarEventCut,
): Promise<void> {
  await client.query(calendarEventSql.cut, [
    id,
    cut.rrule,
    cut.recurrenceUntil,
  ]);
  await client.query(calendarEventSql.dropExceptionsFrom, [
    id,
    cut.fromOriginalStart,
  ]);
}

export class PostgresCalendarEventRepository implements ICalendarEventRepository {
  async list(
    actorId: string,
    range: ICalendarEventRange,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendarEventSeries[], DomainError>> {
    return withActor<ICalendarEventSeries[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const events = await client.query<ICalendarEventRow>(
          calendarEventSql.list,
          [actor.householdId, range.from, range.to, range.calendarIds ?? null],
        );
        const recurring = events.rows
          .filter((row) => row.rrule)
          .map((row) => row.id);
        const exceptions = recurring.length
          ? (
              await client.query<IExceptionRow>(calendarEventSql.exceptions, [
                recurring,
              ])
            ).rows
          : [];
        return [
          events.rows.map((row) => ({
            event: calendarEvent(row),
            exceptions: exceptions
              .filter((exception) => exception.event_id === row.id)
              .map((exception): ICalendarEventException => ({
                originalStart: exception.original_start,
                cancelled: exception.cancelled,
                override: exception.override,
              })),
          })),
          null,
        ];
      },
      expectedHouseholdId,
    );
  }

  async get(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>> {
    return withActor<CalendarEvent>(
      actorId,
      Access.householdMember,
      (client, actor) => readEvent(client, id, actor.householdId),
      expectedHouseholdId,
    );
  }

  async create(
    actorId: string,
    id: string,
    data: CalendarEventInput,
    recurrenceUntil: string | null,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>> {
    return withActor<CalendarEvent>(
      actorId,
      Access.householdMember,
      (client, actor) =>
        insertEvent(client, actorId, actor.householdId, {
          id,
          data,
          recurrenceUntil,
        }),
      expectedHouseholdId,
    );
  }

  async replace(
    actorId: string,
    id: string,
    data: CalendarEventInput,
    recurrenceUntil: string | null,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>> {
    return withActor<CalendarEvent>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const locked = await lockEvent(client, id, actor.householdId);
        if (locked) return [null, locked];
        const invalid = await validateInput(client, actor.householdId, data);
        if (invalid) return [null, invalid];
        const params = eventParams(data, recurrenceUntil);
        await client.query(calendarEventSql.dropRescheduledExceptions, [
          id,
          ...params.slice(3, 10),
        ]);
        await client.query(calendarEventSql.replace, [id, ...params]);
        await setAttendees(client, id, data.attendeeUserIds);
        return readEvent(client, id, actor.householdId);
      },
      expectedHouseholdId,
    );
  }

  async delete(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const locked = await lockEvent(client, id, actor.householdId);
        if (locked) return [null, locked];
        await client.query(calendarEventSql.delete, [id]);
        return [null, null];
      },
      expectedHouseholdId,
    );
  }

  async setException(
    actorId: string,
    id: string,
    expectedUpdatedAt: string,
    exception: ICalendarEventException,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const locked = await lockEvent(
          client,
          id,
          actor.householdId,
          expectedUpdatedAt,
        );
        if (locked) return [null, locked];
        await client.query(calendarEventSql.setException, [
          id,
          exception.originalStart,
          exception.cancelled,
          exception.override && JSON.stringify(exception.override),
        ]);
        return [null, null];
      },
      expectedHouseholdId,
    );
  }

  async cut(
    actorId: string,
    id: string,
    expectedUpdatedAt: string,
    cut: ICalendarEventCut,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const locked = await lockEvent(
          client,
          id,
          actor.householdId,
          expectedUpdatedAt,
        );
        if (locked) return [null, locked];
        await applyCut(client, id, cut);
        return [null, null];
      },
      expectedHouseholdId,
    );
  }

  async split(
    actorId: string,
    id: string,
    expectedUpdatedAt: string,
    cut: ICalendarEventCut,
    next: INewCalendarEventSeries,
    expectedHouseholdId?: string,
  ): Promise<Result<CalendarEvent, DomainError>> {
    return withActor<CalendarEvent>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const locked = await lockEvent(
          client,
          id,
          actor.householdId,
          expectedUpdatedAt,
        );
        if (locked) return [null, locked];
        const invalid = await validateInput(
          client,
          actor.householdId,
          next.data,
        );
        if (invalid) return [null, invalid];
        await applyCut(client, id, cut);
        return insertEvent(client, actorId, actor.householdId, next);
      },
      expectedHouseholdId,
    );
  }
}
