import type { Pool, PoolClient } from "pg";
import { tryCatch } from "../utils/tryCatch";

/** Commits when `work` resolves and rolls back when it throws, rethrowing the original error. */
export async function withTransaction<T>(
  pool: Pick<Pool, "connect">,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const [result, error] = await tryCatch(async () => {
      const value = await work(client);
      await client.query("COMMIT");
      return value;
    });
    if (error) {
      await tryCatch(() => client.query("ROLLBACK"));
      throw error;
    }
    return result;
  } finally {
    client.release();
  }
}
