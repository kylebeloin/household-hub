import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { Pool } from "pg";
import { createApp } from "../src/app";
import { migrate } from "../src/db/migrate";
import { PostgresHealthRepository } from "../src/repositories/health-repository";
import { HealthService } from "../src/services/health-service";

const connectionString = process.env.DATABASE_URL;

test("PostgreSQL migration and health smoke test", { skip: !connectionString }, async () => {
  const schema = `smoke_${randomUUID().replaceAll("-", "")}`;
  const admin = new Pool({ connectionString });
  const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    await admin.query(`CREATE SCHEMA "${schema}"`);
    await Promise.all([migrate(pool), migrate(pool)]);
    await migrate(pool);

    const tables = await pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
      [schema],
    );
    assert.deepEqual(tables.rows.map((row) => row.table_name), ["households", "schema_migrations"]);
    const migrations = await pool.query("SELECT version, name FROM schema_migrations");
    assert.deepEqual(migrations.rows, [{ version: 1, name: "households" }]);

    const id = randomUUID();
    await pool.query("INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)", [id, "Home", "Europe/London"]);
    await assert.rejects(pool.query("INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)", [id, "Other", "UTC"]));
    await assert.rejects(pool.query("INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)", [randomUUID(), "  ", "UTC"]));
    await assert.rejects(pool.query("INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)", [randomUUID(), "Home", ""]));
    await assert.rejects(pool.query("INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)", [randomUUID(), null, "UTC"]));

    const app = createApp(new HealthService(new PostgresHealthRepository(pool)));
    app.listen(0, "127.0.0.1");
    await once(app, "listening");
    try {
      const address = app.address();
      assert(address && typeof address !== "string");
      const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { status: "ok", database: "ok" });
    } finally {
      await new Promise<void>((resolve, reject) =>
        app.close((error) => error ? reject(error) : resolve()));
    }
  } finally {
    await pool.end();
    try {
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await admin.end();
    }
  }
});
