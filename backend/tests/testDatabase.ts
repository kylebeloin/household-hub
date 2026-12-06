import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { MockDatabase } from "../src/db/Database.mock";

export const connectionString = process.env.DATABASE_URL;

/**
 * Runs `work` against a fresh, unmigrated schema that repositories also use,
 * then drops it.
 */
export async function withTestSchema(
  prefix: string,
  work: (pool: Pool, schema: string) => Promise<void>,
): Promise<void> {
  const schema = `${prefix}_${randomUUID().replaceAll("-", "")}`;
  const admin = new Pool({ connectionString });
  const pool = new Pool({
    connectionString,
    options: `-c search_path=${schema}`,
  });
  const database = new MockDatabase(pool);
  try {
    await admin.query(`CREATE SCHEMA "${schema}"`);
    await work(pool, schema);
  } finally {
    await database.restore();
    await pool.end();
    try {
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await admin.end();
    }
  }
}
