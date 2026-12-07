import type { PoolClient } from "pg";
import { NotFoundError, type DomainError } from "../../errors";
import type {
  ICalendar,
  ICalendarInput,
  ICalendarUpdate,
} from "../../models/calendar";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import { calendar, calendarSql, defaultCalendar } from "./calendarSql";
import { InvalidCalendarOwnerError } from "./errors";
import type { ICalendarRepository } from "./ICalendarRepository";
import type { ICalendarRow } from "./ICalendarRow";

async function validateOwner(
  client: PoolClient,
  householdId: string | null,
  ownerUserId: string | null | undefined,
): Promise<InvalidCalendarOwnerError | null> {
  if (!ownerUserId) return null;
  const result = await client.query(calendarSql.member, [
    ownerUserId,
    householdId,
  ]);
  return result.rowCount ? null : new InvalidCalendarOwnerError();
}

export class PostgresCalendarRepository implements ICalendarRepository {
  async list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendar[], DomainError>> {
    return withActor<ICalendar[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        let result = await client.query<ICalendarRow>(calendarSql.list, [
          actor.householdId,
        ]);
        if (!result.rowCount) {
          await client.query(calendarSql.lockHousehold, [actor.householdId]);
          await client.query(calendarSql.ensureDefault, [
            actor.householdId,
            defaultCalendar.name,
            defaultCalendar.color,
          ]);
          result = await client.query<ICalendarRow>(calendarSql.list, [
            actor.householdId,
          ]);
        }
        return [result.rows.map(calendar), null];
      },
      expectedHouseholdId,
    );
  }

  async create(
    actorId: string,
    id: string,
    data: ICalendarInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendar, DomainError>> {
    return withActor<ICalendar>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const invalid = await validateOwner(
          client,
          actor.householdId,
          data.ownerUserId,
        );
        if (invalid) return [null, invalid];
        const result = await client.query<ICalendarRow>(calendarSql.create, [
          id,
          actor.householdId,
          data.ownerUserId ?? null,
          data.name,
          data.color,
        ]);
        return [calendar(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  async update(
    actorId: string,
    id: string,
    data: ICalendarUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendar, DomainError>> {
    return withActor<ICalendar>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const invalid = await validateOwner(
          client,
          actor.householdId,
          data.ownerUserId,
        );
        if (invalid) return [null, invalid];
        const result = await client.query<ICalendarRow>(calendarSql.update, [
          id,
          actor.householdId,
          data.name ?? null,
          data.color ?? null,
          data.ownerUserId !== undefined,
          data.ownerUserId ?? null,
        ]);
        return result.rows[0]
          ? [calendar(result.rows[0]), null]
          : [null, new NotFoundError()];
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
        const result = await client.query(calendarSql.delete, [
          id,
          actor.householdId,
        ]);
        return result.rowCount ? [null, null] : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }
}
