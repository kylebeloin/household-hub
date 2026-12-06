import { isUniqueViolation } from "../../db/postgresErrors";
import { NotFoundError, type DomainError } from "../../errors";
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
          "INSERT INTO todo_lists (household_id) VALUES ($1)",
          [id],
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
}
