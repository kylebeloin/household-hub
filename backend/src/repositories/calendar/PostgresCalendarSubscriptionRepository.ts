import type { PoolClient } from "pg";
import type { IImportedEvent } from "../../calendar";
import { Database } from "../../db/Database";
import { withTransaction } from "../../db/transaction";
import { NotFoundError, type DomainError } from "../../errors";
import type { ICalendar, ICalendarSubscription } from "../../models/calendar";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import { calendar } from "./calendarSql";
import { InvalidAttendeeError } from "./errors";
import type {
  ICalendarSubscriptionRepository,
  INewCalendarSubscription,
  ISubscriptionFeed,
} from "./ICalendarSubscriptionRepository";
import type { ICalendarRow } from "./ICalendarRow";
import {
  calendarSubscription,
  eventColumns,
  subscriptionSql,
  type ICalendarSubscriptionRow,
} from "./subscriptionSql";

interface IFeedRow {
  id: string;
  encrypted_url: Buffer;
  timezone: string;
}

const feed = (row: IFeedRow): ISubscriptionFeed => ({
  id: row.id,
  encryptedUrl: row.encrypted_url,
  timezone: row.timezone,
});

async function writeEvents(
  client: PoolClient,
  subscriptionId: string,
  calendarId: string,
  timezone: string,
  events: readonly IImportedEvent[],
): Promise<void> {
  const columns = eventColumns(events);
  await client.query(subscriptionSql.upsertEvents, [
    calendarId,
    timezone,
    ...columns,
  ]);
  await client.query(subscriptionSql.deleteMissing, [calendarId, columns[0]]);
  await applyAttendees(client, subscriptionId, calendarId);
}

async function applyAttendees(
  client: PoolClient,
  subscriptionId: string,
  calendarId: string,
): Promise<void> {
  const params = [calendarId, subscriptionId];
  await client.query(subscriptionSql.dropEventAttendees, params);
  await client.query(subscriptionSql.addEventAttendees, params);
}

/** Replaces the subscription's attendees; `null` when one is not in the household. */
async function saveAttendees(
  client: PoolClient,
  subscriptionId: string,
  householdId: string | null,
  attendeeUserIds: readonly string[],
): Promise<InvalidAttendeeError | null> {
  if (attendeeUserIds.length) {
    const members = await client.query(subscriptionSql.members, [
      attendeeUserIds,
      householdId,
    ]);
    if (members.rowCount !== attendeeUserIds.length) {
      return new InvalidAttendeeError();
    }
  }
  await client.query(subscriptionSql.clearAttendees, [subscriptionId]);
  await client.query(subscriptionSql.addAttendees, [
    subscriptionId,
    attendeeUserIds,
  ]);
  return null;
}

export class PostgresCalendarSubscriptionRepository implements ICalendarSubscriptionRepository {
  householdZone(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<string, DomainError>> {
    return withActor<string>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<{ timezone: string }>(
          subscriptionSql.householdZone,
          [actor.householdId],
        );
        return [result.rows[0].timezone, null];
      },
      expectedHouseholdId,
    );
  }

  list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendarSubscription[], DomainError>> {
    return withActor<ICalendarSubscription[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<ICalendarSubscriptionRow>(
          subscriptionSql.list,
          [actor.householdId],
        );
        return [result.rows.map(calendarSubscription), null];
      },
      expectedHouseholdId,
    );
  }

  create(
    actorId: string,
    data: INewCalendarSubscription,
    expectedHouseholdId?: string,
  ) {
    return withActor<{
      calendar: ICalendar;
      subscription: ICalendarSubscription;
    }>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const created = await client.query<ICalendarRow>(
          subscriptionSql.createCalendar,
          [data.calendarId, actor.householdId, actorId, data.name, data.color],
        );
        await client.query(subscriptionSql.create, [
          data.id,
          data.calendarId,
          actorId,
          data.encryptedUrl,
        ]);
        const invalid = await saveAttendees(
          client,
          data.id,
          actor.householdId,
          data.attendeeUserIds,
        );
        if (invalid) return [null, invalid];
        const zone = await client.query<{ timezone: string }>(
          subscriptionSql.householdZone,
          [actor.householdId],
        );
        await writeEvents(
          client,
          data.id,
          data.calendarId,
          zone.rows[0].timezone,
          data.events,
        );
        const saved = await client.query<ICalendarSubscriptionRow>(
          subscriptionSql.succeeded,
          [data.id],
        );
        return [
          {
            calendar: calendar(created.rows[0]),
            subscription: calendarSubscription(saved.rows[0]),
          },
          null,
        ];
      },
      expectedHouseholdId,
    );
  }

  feed(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ISubscriptionFeed, DomainError>> {
    return withActor<ISubscriptionFeed>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<IFeedRow>(subscriptionSql.feed, [
          id,
          actor.householdId,
        ]);
        return result.rows[0]
          ? [feed(result.rows[0]), null]
          : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }

  setAttendees(
    actorId: string,
    id: string,
    attendeeUserIds: readonly string[],
    expectedHouseholdId?: string,
  ): Promise<Result<ICalendarSubscription, DomainError>> {
    return withActor<ICalendarSubscription>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const locked = await client.query<{ calendar_id: string }>(
          subscriptionSql.lockInHousehold,
          [id, actor.householdId],
        );
        const row = locked.rows[0];
        if (!row) return [null, new NotFoundError()];
        const invalid = await saveAttendees(
          client,
          id,
          actor.householdId,
          attendeeUserIds,
        );
        if (invalid) return [null, invalid];
        await applyAttendees(client, id, row.calendar_id);
        const saved = await client.query<ICalendarSubscriptionRow>(
          subscriptionSql.get,
          [id],
        );
        return [calendarSubscription(saved.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  async allFeeds(): Promise<ISubscriptionFeed[]> {
    const result = await Database.connection.query<IFeedRow>(
      subscriptionSql.feed,
      [null, null],
    );
    return result.rows.map(feed);
  }

  saveEvents(
    id: string,
    events: readonly IImportedEvent[],
  ): Promise<ICalendarSubscription | null> {
    return withTransaction(Database.connection, async (client) => {
      const locked = await client.query<{
        calendar_id: string;
        timezone: string;
      }>(subscriptionSql.lock, [id]);
      const row = locked.rows[0];
      if (!row) return null;
      await writeEvents(client, id, row.calendar_id, row.timezone, events);
      const saved = await client.query<ICalendarSubscriptionRow>(
        subscriptionSql.succeeded,
        [id],
      );
      return calendarSubscription(saved.rows[0]);
    });
  }

  async saveFailure(
    id: string,
    error: string,
  ): Promise<ICalendarSubscription | null> {
    const result = await Database.connection.query<ICalendarSubscriptionRow>(
      subscriptionSql.failed,
      [id, error.slice(0, 500)],
    );
    return result.rows[0] ? calendarSubscription(result.rows[0]) : null;
  }
}
