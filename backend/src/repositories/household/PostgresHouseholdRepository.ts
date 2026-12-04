import type { PoolClient } from "pg";
import { DatabaseService } from "../../db/DatabaseService";
import type { IHousehold, IHouseholdMember } from "../../models/household";
import type { HouseholdResult } from "./HouseholdResult";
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
    return DatabaseService.connection;
  }

  private async withActor<T>(
    actorId: string,
    access: "read" | "create" | "delete" | "write",
    action: (
      client: PoolClient,
      actor: IActorRow,
    ) => Promise<HouseholdResult<T>>,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<T>> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.withActorOnce(
          actorId,
          access,
          action,
          expectedHouseholdId,
        );
      } catch (error) {
        if (
          attempt >= maxTransactionAttempts ||
          typeof error !== "object" ||
          error === null ||
          !("code" in error) ||
          error.code !== "40P01"
        )
          throw error;
      }
    }
  }

  private async withActorOnce<T>(
    actorId: string,
    access: "read" | "create" | "delete" | "write",
    action: (
      client: PoolClient,
      actor: IActorRow,
    ) => Promise<HouseholdResult<T>>,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<T>> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<IActorRow>(
        "SELECT household_id, role FROM users WHERE id = $1 FOR UPDATE",
        [actorId],
      );
      const actor = result.rows[0];
      let outcome: HouseholdResult<T>;
      if (!actor) {
        outcome = { error: "forbidden" };
      } else if (
        expectedHouseholdId !== undefined &&
        expectedHouseholdId.toLowerCase() !== actor.household_id
      ) {
        outcome = { error: "stale-household" };
      } else if (
        (access === "create" || access === "delete") &&
        actor.role !== "admin"
      ) {
        outcome = { error: "forbidden" };
      } else if (access === "write" && !actor.household_id) {
        outcome = { error: "not-found" };
      } else if (access === "write" && actor.role !== "admin") {
        const owner = await client.query<{ owner_user_id: string | null }>(
          "SELECT owner_user_id FROM households WHERE id = $1 FOR UPDATE",
          [actor.household_id],
        );
        outcome = !owner.rows[0]
          ? { error: "not-found" }
          : owner.rows[0].owner_user_id !== actorId
            ? { error: "forbidden" }
            : await action(client, actor);
      } else {
        outcome = await action(client, actor);
      }
      await client.query("COMMIT");
      return outcome;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        /* Preserve the original error. */
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async get(actorId: string): Promise<HouseholdResult<IHousehold>> {
    return this.withActor<IHousehold>(
      actorId,
      "read",
      async (client, actor) => {
        if (!actor.household_id) return { error: "not-found" };
        const result = await client.query<IHouseholdRow>(
          "SELECT id, name, timezone, owner_user_id FROM households WHERE id = $1",
          [actor.household_id],
        );
        return result.rows[0]
          ? { value: household(result.rows[0]) }
          : { error: "not-found" };
      },
    );
  }

  async listMembers(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<IHouseholdMember[]>> {
    return this.withActor<IHouseholdMember[]>(
      actorId,
      "read",
      async (client, actor) => {
        if (!actor.household_id) return { error: "not-found" };
        const result = await client.query<IHouseholdMember>(
          `SELECT id, email, display_name AS "displayName", role
         FROM users WHERE household_id = $1 ORDER BY created_at, id`,
          [actor.household_id],
        );
        return { value: result.rows };
      },
      expectedHouseholdId,
    );
  }

  async create(
    actorId: string,
    id: string,
    data: IHouseholdData,
  ): Promise<HouseholdResult<IHousehold>> {
    return this.withActor<IHousehold>(
      actorId,
      "create",
      async (client, actor) => {
        if (actor.household_id) return { error: "conflict" };
        const result = await client.query<IHouseholdRow>(
          `INSERT INTO households (id, name, timezone, owner_user_id)
         VALUES ($1, $2, $3, $4) RETURNING id, name, timezone, owner_user_id`,
          [id, data.name, data.timezone, actorId],
        );
        await client.query(
          "UPDATE users SET household_id = $1, updated_at = now() WHERE id = $2",
          [id, actorId],
        );
        return { value: household(result.rows[0]) };
      },
    );
  }

  async update(
    actorId: string,
    data: Partial<IHouseholdData>,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<IHousehold>> {
    return this.withActor<IHousehold>(
      actorId,
      "write",
      async (client, actor) => {
        if (!actor.household_id) return { error: "not-found" };
        const result = await client.query<IHouseholdRow>(
          `UPDATE households SET name = COALESCE($1, name), timezone = COALESCE($2, timezone)
         WHERE id = $3 RETURNING id, name, timezone, owner_user_id`,
          [data.name, data.timezone, actor.household_id],
        );
        return result.rows[0]
          ? { value: household(result.rows[0]) }
          : { error: "not-found" };
      },
      expectedHouseholdId,
    );
  }

  async delete(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<null>> {
    return this.withActor<null>(
      actorId,
      "delete",
      async (client, actor) => {
        if (!actor.household_id) return { error: "not-found" };
        const result = await client.query(
          "DELETE FROM households WHERE id = $1",
          [actor.household_id],
        );
        return result.rowCount ? { value: null } : { error: "not-found" };
      },
      expectedHouseholdId,
    );
  }

  async addMember(
    actorId: string,
    data: INewHouseholdMember,
    expectedHouseholdId?: string,
  ): Promise<HouseholdResult<IHouseholdMember>> {
    try {
      return await this.withActor<IHouseholdMember>(
        actorId,
        "write",
        async (client, actor) => {
          if (!actor.household_id) return { error: "not-found" };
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
          return { value: result.rows[0] };
        },
        expectedHouseholdId,
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505" &&
        "constraint" in error &&
        error.constraint === "users_email_key"
      )
        return { error: "conflict" };
      throw error;
    }
  }
}
