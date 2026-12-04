import type { Pool } from "pg";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const advisoryLockId = 1752130914;
const loadModule = createRequire(__filename);

function loadMigrations(): { version: number; name: string; sql: string }[] {
  const directory = join(__dirname, "migrations");
  const files = readdirSync(directory)
    .filter((file) => /^\d{3}-.+\.(?:ts|js)$/.test(file))
    .sort();
  const migrations = files.map((file) => {
    const exports: unknown[] = Object.values(
      loadModule(join(directory, file)) as Record<string, unknown>,
    );
    if (exports.length !== 1) throw new Error(`Invalid migration ${file}`);
    const migration = exports[0] as {
      version: number;
      name: string;
      sql: string;
    };
    if (
      !migration ||
      migration.version !== Number(file.slice(0, 3)) ||
      typeof migration.name !== "string" ||
      typeof migration.sql !== "string"
    ) {
      throw new Error(`Invalid migration ${file}`);
    }
    return migration;
  });
  if (
    new Set(migrations.map((migration) => migration.version)).size !==
    migrations.length
  ) {
    throw new Error("Duplicate migration version");
  }
  return migrations;
}

export async function migrate(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serialize migration runners, including first-time tracking table creation.
    await client.query("SELECT pg_advisory_xact_lock($1)", [advisoryLockId]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version integer PRIMARY KEY,
        name text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    for (const migration of loadMigrations()) {
      const applied = await client.query(
        "SELECT name FROM schema_migrations WHERE version = $1",
        [migration.version],
      );
      if (applied.rowCount) {
        if (applied.rows[0].name !== migration.name) {
          throw new Error(
            `Migration version ${migration.version} has a different name`,
          );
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
    try {
      await client.query("ROLLBACK");
    } catch {
      /* Preserve the original migration error. */
    }
    throw error;
  } finally {
    client.release();
  }
}
