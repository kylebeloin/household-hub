import { isUniqueViolation } from "../../db/postgresErrors";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  type DomainError,
} from "../../errors";
import type { IHousehold, IHouseholdMember } from "../../models/household";
import { tryCatch } from "../../utils/tryCatch";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import { defaultSettings, settingsJson } from "../user-settings";
import { EmailInUseError, HouseholdExistsError } from "./errors";
import type { IHouseholdData } from "./IHouseholdData";
import type { IHouseholdRepository } from "./IHouseholdRepository";
import type { INewHouseholdMember } from "./INewHouseholdMember";

interface IHouseholdRow {
  id: string;
  name: string;
  timezone: string;
  owner_user_id: string | null;
}

function household(row: IHouseholdRow): IHousehold {
  return {
    id: row.id,
    name: row.name,
    timezone: row.timezone,
    ownerUserId: row.owner_user_id,
  };
}

export class PostgresHouseholdRepository implements IHouseholdRepository {
  async get(actorId: string): Promise<Result<IHousehold, DomainError>> {
    return withActor<IHousehold>(actorId, Access.any, async (client, actor) => {
      if (!actor.householdId) return [null, new NotFoundError()];
      const result = await client.query<IHouseholdRow>(
        "SELECT id, name, timezone, owner_user_id FROM households WHERE id = $1",
        [actor.householdId],
      );
      return result.rows[0]
        ? [household(result.rows[0]), null]
        : [null, new NotFoundError()];
    });
  }

  async listMembers(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember[], DomainError>> {
    return withActor<IHouseholdMember[]>(
      actorId,
      Access.any,
      async (client, actor) => {
        if (!actor.householdId) return [null, new NotFoundError()];
        const result = await client.query<IHouseholdMember>(
          `SELECT u.id, u.email, u.display_name AS "displayName", u.role, ${settingsJson} AS settings
         FROM users u LEFT JOIN user_settings s ON s.user_id = u.id
         WHERE u.household_id = $1 ORDER BY u.created_at, u.id`,
          [actor.householdId],
        );
        return [result.rows, null];
      },
      expectedHouseholdId,
    );
  }

  async create(
    actorId: string,
    id: string,
    data: IHouseholdData,
  ): Promise<Result<IHousehold, DomainError>> {
    return withActor<IHousehold>(
      actorId,
      Access.adminOnly,
      async (client, actor) => {
        if (actor.householdId) return [null, new HouseholdExistsError()];
        const result = await client.query<IHouseholdRow>(
          `INSERT INTO households (id, name, timezone, owner_user_id)
         VALUES ($1, $2, $3, $4) RETURNING id, name, timezone, owner_user_id`,
          [id, data.name, data.timezone, actorId],
        );
        await client.query(
          "UPDATE users SET household_id = $1, updated_at = now() WHERE id = $2",
          [id, actorId],
        );
        return [household(result.rows[0]), null];
      },
    );
  }

  async update(
    actorId: string,
    data: Partial<IHouseholdData>,
    expectedHouseholdId?: string,
  ): Promise<Result<IHousehold, DomainError>> {
    return withActor<IHousehold>(
      actorId,
      Access.householdOwnerOrAdmin,
      async (client, actor) => {
        if (!actor.householdId) return [null, new NotFoundError()];
        const result = await client.query<IHouseholdRow>(
          `UPDATE households SET name = COALESCE($1, name), timezone = COALESCE($2, timezone)
         WHERE id = $3 RETURNING id, name, timezone, owner_user_id`,
          [data.name, data.timezone, actor.householdId],
        );
        return result.rows[0]
          ? [household(result.rows[0]), null]
          : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }

  async delete(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.adminOnly,
      async (client, actor) => {
        if (!actor.householdId) return [null, new NotFoundError()];
        const result = await client.query(
          "DELETE FROM households WHERE id = $1",
          [actor.householdId],
        );
        return result.rowCount ? [null, null] : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }

  async addMember(
    actorId: string,
    data: INewHouseholdMember,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember, DomainError>> {
    const [result, error] = await tryCatch(() =>
      withActor<IHouseholdMember>(
        actorId,
        Access.householdOwnerOrAdmin,
        async (client, actor) => {
          if (!actor.householdId) return [null, new NotFoundError()];
          const result = await client.query<Omit<IHouseholdMember, "settings">>(
            `INSERT INTO users (id, household_id, email, display_name, role, password_hash)
           VALUES ($1, $2, $3, $4, 'member', $5)
           RETURNING id, email, display_name AS "displayName", role`,
            [
              data.id,
              actor.householdId,
              data.email,
              data.displayName,
              data.passwordHash,
            ],
          );
          return [{ ...result.rows[0], settings: defaultSettings }, null];
        },
        expectedHouseholdId,
      ),
    );
    if (!error) return result;
    if (isUniqueViolation(error, "users_email_key"))
      return [null, new EmailInUseError()];
    throw error;
  }

  async updateMember(
    actorId: string,
    id: string,
    data: { displayName?: string; role?: "admin" | "member" },
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdOwnerOrAdmin,
      async (client, actor) => {
        const target = await client.query<{ role: "admin" | "member" }>(
          "SELECT role FROM users WHERE id = $1 AND household_id = $2 FOR UPDATE",
          [id, actor.householdId],
        );
        if (!target.rows[0]) return [null, new NotFoundError()];
        if (
          actor.role !== "admin" &&
          (target.rows[0].role === "admin" || data.role !== undefined)
        )
          return [null, new ForbiddenError()];
        if (
          id === actorId &&
          data.role !== undefined &&
          data.role !== actor.role
        )
          return [null, new ConflictError()];
        if (target.rows[0].role === "admin" && data.role === "member") {
          const admins = await client.query(
            "SELECT id FROM users WHERE household_id = $1 AND role = 'admin' FOR UPDATE",
            [actor.householdId],
          );
          if ((admins.rowCount ?? 0) <= 1) return [null, new ConflictError()];
        }
        await client.query(
          `UPDATE users SET display_name = COALESCE($2, display_name), role = COALESCE($3, role),
          session_version = session_version + CASE WHEN $3::text IS NOT NULL AND role <> $3 THEN 1 ELSE 0 END,
          updated_at = now() WHERE id = $1`,
          [id, data.displayName ?? null, data.role ?? null],
        );
        return [null, null];
      },
      expectedHouseholdId,
    );
  }

  async resetMemberPassword(
    actorId: string,
    id: string,
    passwordHash: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdOwnerOrAdmin,
      async (client, actor) => {
        const target = await client.query<{ role: "admin" | "member" }>(
          "SELECT role FROM users WHERE id = $1 AND household_id = $2 FOR UPDATE",
          [id, actor.householdId],
        );
        if (!target.rows[0]) return [null, new NotFoundError()];
        if (actor.role !== "admin" && target.rows[0].role === "admin")
          return [null, new ForbiddenError()];
        if (id === actorId) return [null, new ConflictError()];
        await client.query(
          "UPDATE users SET password_hash = $2, session_version = session_version + 1, updated_at = now() WHERE id = $1",
          [id, passwordHash],
        );
        return [null, null];
      },
      expectedHouseholdId,
    );
  }

  async removeMember(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdOwnerOrAdmin,
      async (client, actor) => {
        const target = await client.query<{
          role: "admin" | "member";
          owner: boolean;
        }>(
          `SELECT u.role, h.owner_user_id = u.id AS owner FROM users u
         JOIN households h ON h.id = u.household_id WHERE u.id = $1 AND u.household_id = $2 FOR UPDATE OF u`,
          [id, actor.householdId],
        );
        if (!target.rows[0]) return [null, new NotFoundError()];
        if (actor.role !== "admin" && target.rows[0].role === "admin")
          return [null, new ForbiddenError()];
        if (id === actorId || target.rows[0].owner)
          return [null, new ConflictError()];
        await client.query(
          "SELECT id FROM chores WHERE household_id = $1 ORDER BY id FOR UPDATE",
          [actor.householdId],
        );
        await client.query(
          `SELECT s.id FROM calendar_subscriptions s JOIN calendars c ON c.id = s.calendar_id
         WHERE c.household_id = $1 ORDER BY s.id FOR UPDATE OF s`,
          [actor.householdId],
        );
        await client.query(
          "UPDATE users SET household_id = NULL, session_version = session_version + 1, updated_at = now() WHERE id = $1",
          [id],
        );
        await client.query(
          `UPDATE todo_items t SET assignee_user_id = NULL, updated_at = now()
         FROM todo_lists l WHERE t.list_id = l.id AND l.household_id = $1 AND t.assignee_user_id = $2 AND t.completed_at IS NULL`,
          [actor.householdId, id],
        );
        await client.query(
          "UPDATE chores SET assignee_user_id = NULL, updated_at = now() WHERE household_id = $1 AND assignee_user_id = $2",
          [actor.householdId, id],
        );
        await client.query(
          `DELETE FROM chore_rotation_members r USING chores c
         WHERE r.chore_id = c.id AND c.household_id = $1 AND r.user_id = $2`,
          [actor.householdId, id],
        );
        // A rotation with nobody left is invalid; it becomes unassigned (anyone).
        await client.query(
          `UPDATE chores c SET assignment = 'fixed', updated_at = now()
         WHERE c.household_id = $1 AND c.assignment = 'rotate'
           AND NOT EXISTS (SELECT 1 FROM chore_rotation_members r WHERE r.chore_id = c.id)`,
          [actor.householdId],
        );
        await client.query(
          `UPDATE chore_occurrences o SET assignee_user_id = NULL, updated_at = now()
         FROM chores c WHERE o.chore_id = c.id AND c.household_id = $1 AND o.assignee_user_id = $2 AND o.status = 'open'`,
          [actor.householdId, id],
        );
        await client.query(
          "UPDATE calendars SET owner_user_id = NULL, updated_at = now() WHERE household_id = $1 AND owner_user_id = $2",
          [actor.householdId, id],
        );
        await client.query(
          `DELETE FROM event_attendees a USING events e, calendars c
         WHERE a.event_id = e.id AND e.calendar_id = c.id AND c.household_id = $1 AND a.user_id = $2`,
          [actor.householdId, id],
        );
        await client.query(
          `DELETE FROM calendar_subscription_attendees a USING calendar_subscriptions s, calendars c
         WHERE a.subscription_id = s.id AND s.calendar_id = c.id AND c.household_id = $1 AND a.user_id = $2`,
          [actor.householdId, id],
        );
        await client.query(
          `DELETE FROM user_calendar_preferences p USING calendars c
         WHERE p.calendar_id = c.id AND c.household_id = $1 AND p.user_id = $2`,
          [actor.householdId, id],
        );
        return [null, null];
      },
      expectedHouseholdId,
    );
  }
}
