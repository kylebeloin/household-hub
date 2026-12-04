import type { PoolClient } from "pg";
import { Database } from "../../db/Database";
import { isDeadlock, isUniqueViolation } from "../../db/postgresErrors";
import { withTransaction } from "../../db/transaction";
import type { IHousehold, IHouseholdMember } from "../../models/household";
import { tryCatch } from "../../utils/tryCatch";
import type { Result } from "../../utils/types";
import type { HouseholdError } from "./HouseholdError";
import type { IHouseholdData } from "./IHouseholdData";
import type { IHouseholdRepository } from "./IHouseholdRepository";
import type { INewHouseholdMember } from "./INewHouseholdMember";

interface IActorRow {
  household_id: string | null;
  role: "admin" | "member";
}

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

const maxTransactionAttempts = 3;

export class PostgresHouseholdRepository implements IHouseholdRepository {
  private get pool() {
    return Database.connection;
  }

  private async withActor<T>(
    actorId: string,
    access: "read" | "create" | "delete" | "write",
    action: (
      client: PoolClient,
      actor: IActorRow,
    ) => Promise<Result<T, HouseholdError>>,
    expectedHouseholdId?: string,
  ): Promise<Result<T, HouseholdError>> {
    for (let attempt = 1; ; attempt++) {
      const [result, error] = await tryCatch(() =>
        this.withActorOnce(actorId, access, action, expectedHouseholdId),
      );
      if (!error) return result;
      if (attempt >= maxTransactionAttempts || !isDeadlock(error)) throw error;
    }
  }

  private withActorOnce<T>(
    actorId: string,
    access: "read" | "create" | "delete" | "write",
    action: (
      client: PoolClient,
      actor: IActorRow,
    ) => Promise<Result<T, HouseholdError>>,
    expectedHouseholdId?: string,
  ): Promise<Result<T, HouseholdError>> {
    return withTransaction(this.pool, async (client) => {
      const result = await client.query<IActorRow>(
        "SELECT household_id, role FROM users WHERE id = $1 FOR UPDATE",
        [actorId],
      );
      const actor = result.rows[0];
      if (!actor) return [null, "forbidden"];
      if (
        expectedHouseholdId !== undefined &&
        expectedHouseholdId.toLowerCase() !== actor.household_id
      ) {
        return [null, "stale-household"];
      }
      if (
        (access === "create" || access === "delete") &&
        actor.role !== "admin"
      ) {
        return [null, "forbidden"];
      }
      if (access === "write" && !actor.household_id) return [null, "not-found"];
      if (access === "write" && actor.role !== "admin") {
        const owner = await client.query<{ owner_user_id: string | null }>(
          "SELECT owner_user_id FROM households WHERE id = $1 FOR UPDATE",
          [actor.household_id],
        );
        if (!owner.rows[0]) return [null, "not-found"];
        if (owner.rows[0].owner_user_id !== actorId) return [null, "forbidden"];
      }
      return action(client, actor);
    });
  }

  async get(actorId: string): Promise<Result<IHousehold, HouseholdError>> {
    return this.withActor<IHousehold>(
      actorId,
      "read",
      async (client, actor) => {
        if (!actor.household_id) return [null, "not-found"];
        const result = await client.query<IHouseholdRow>(
          "SELECT id, name, timezone, owner_user_id FROM households WHERE id = $1",
          [actor.household_id],
        );
        return result.rows[0]
          ? [household(result.rows[0]), null]
          : [null, "not-found"];
      },
    );
  }

  async listMembers(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember[], HouseholdError>> {
    return this.withActor<IHouseholdMember[]>(
      actorId,
      "read",
      async (client, actor) => {
        if (!actor.household_id) return [null, "not-found"];
        const result = await client.query<IHouseholdMember>(
          `SELECT id, email, display_name AS "displayName", role
         FROM users WHERE household_id = $1 ORDER BY created_at, id`,
          [actor.household_id],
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
  ): Promise<Result<IHousehold, HouseholdError>> {
    return this.withActor<IHousehold>(
      actorId,
      "create",
      async (client, actor) => {
        if (actor.household_id) return [null, "conflict"];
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
  ): Promise<Result<IHousehold, HouseholdError>> {
    return this.withActor<IHousehold>(
      actorId,
      "write",
      async (client, actor) => {
        if (!actor.household_id) return [null, "not-found"];
        const result = await client.query<IHouseholdRow>(
          `UPDATE households SET name = COALESCE($1, name), timezone = COALESCE($2, timezone)
         WHERE id = $3 RETURNING id, name, timezone, owner_user_id`,
          [data.name, data.timezone, actor.household_id],
        );
        return result.rows[0]
          ? [household(result.rows[0]), null]
          : [null, "not-found"];
      },
      expectedHouseholdId,
    );
  }

  async delete(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, HouseholdError>> {
    return this.withActor<null>(
      actorId,
      "delete",
      async (client, actor) => {
        if (!actor.household_id) return [null, "not-found"];
        const result = await client.query(
          "DELETE FROM households WHERE id = $1",
          [actor.household_id],
        );
        return result.rowCount ? [null, null] : [null, "not-found"];
      },
      expectedHouseholdId,
    );
  }

  async addMember(
    actorId: string,
    data: INewHouseholdMember,
    expectedHouseholdId?: string,
  ): Promise<Result<IHouseholdMember, HouseholdError>> {
    const [result, error] = await tryCatch(() =>
      this.withActor<IHouseholdMember>(
        actorId,
        "write",
        async (client, actor) => {
          if (!actor.household_id) return [null, "not-found"];
          const result = await client.query<IHouseholdMember>(
            `INSERT INTO users (id, household_id, email, display_name, role, password_hash)
           VALUES ($1, $2, $3, $4, 'member', $5)
           RETURNING id, email, display_name AS "displayName", role`,
            [
              data.id,
              actor.household_id,
              data.email,
              data.displayName,
              data.passwordHash,
            ],
          );
          return [result.rows[0], null];
        },
        expectedHouseholdId,
      ),
    );
    if (!error) return result;
    if (isUniqueViolation(error, "users_email_key")) return [null, "conflict"];
    throw error;
  }
}
