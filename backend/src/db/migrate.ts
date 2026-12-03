import type { Pool } from "pg";
import { initialHouseholdsMigration } from "./migrations/001-households";

const migrations = [initialHouseholdsMigration];

export async function migrate(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serialize migration runners, including first-time tracking table creation.
    await client.query("SELECT pg_advisory_xact_lock($1)", [1752130914]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version integer PRIMARY KEY,
        name text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    for (const migration of migrations) {
      const applied = await client.query(
        "SELECT name FROM schema_migrations WHERE version = $1",
        [migration.version],
      );
      if (applied.rowCount) {
        if (applied.rows[0].name !== migration.name) {
          throw new Error(`Migration version ${migration.version} has a different name`);
        }
        continue;
      }
      await client.query(migration.sql);
      await client.query(
        "INSERT INTO schema_migrations (version, name) VALUES ($1, $2)",
        [migration.version, migration.name],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
