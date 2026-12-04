import type { PoolClient } from "pg";
import { Database } from "../../db/Database";
import { isDeadlock } from "../../db/postgresErrors";
import { withTransaction } from "../../db/transaction";
import { ForbiddenError, NotFoundError, type DomainError } from "../../errors";
import { UserRole } from "../../models/user";
import { tryCatch } from "../../utils/tryCatch";
import type { Result } from "../../utils/types";
import type { IAccessPolicy } from "./IAccessPolicy";
import type { IActor } from "./IActor";
import { StaleHouseholdError } from "./StaleHouseholdError";

const maxTransactionAttempts = 3;

interface IActorRow {
  household_id: string | null;
  role: UserRole;
}

async function authorize(
  client: PoolClient,
  actorId: string,
  policy: IAccessPolicy,
  expectedHouseholdId?: string,
): Promise<Result<IActor, DomainError>> {
  const result = await client.query<IActorRow>(
    "SELECT household_id, role FROM users WHERE id = $1 FOR UPDATE",
    [actorId],
  );
  const row = result.rows[0];
  if (!row) return [null, new ForbiddenError()];
  const actor: IActor = { householdId: row.household_id, role: row.role };
  if (
    expectedHouseholdId !== undefined &&
    expectedHouseholdId.toLowerCase() !== actor.householdId
  ) {
    return [null, new StaleHouseholdError()];
  }
  if (policy.role && actor.role !== policy.role) {
    return [null, new ForbiddenError()];
  }
  if (policy.inHousehold && !actor.householdId) {
    return [null, new NotFoundError()];
  }
  if (policy.ownerUnlessAdmin && actor.role !== UserRole.Admin) {
    const owner = await client.query<{ owner_user_id: string | null }>(
      "SELECT owner_user_id FROM households WHERE id = $1 FOR UPDATE",
      [actor.householdId],
    );
    if (!owner.rows[0]) return [null, new NotFoundError()];
    if (owner.rows[0].owner_user_id !== actorId) {
      return [null, new ForbiddenError()];
    }
  }
  return [actor, null];
}

/**
 * Runs `action` in a transaction after locking the actor and checking `policy`
 * against their current row. Retries the whole transaction on a deadlock.
 */
export async function withActor<T>(
  actorId: string,
  policy: IAccessPolicy,
  action: (
    client: PoolClient,
    actor: IActor,
  ) => Promise<Result<T, DomainError>>,
  expectedHouseholdId?: string,
): Promise<Result<T, DomainError>> {
  for (let attempt = 1; ; attempt++) {
    const [result, error] = await tryCatch(() =>
      withTransaction(
        Database.connection,
        async (client): Promise<Result<T, DomainError>> => {
          const [actor, denied] = await authorize(
            client,
            actorId,
            policy,
            expectedHouseholdId,
          );
          if (denied) return [null, denied];
          return action(client, actor);
        },
      ),
    );
    if (!error) return result;
    if (attempt >= maxTransactionAttempts || !isDeadlock(error)) throw error;
  }
}
