import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { Pool } from "pg";
import { createApp } from "../src/app";
import { migrate } from "../src/db/migrate";
import { MockDatabase } from "../src/db/Database.mock";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import { createTestContainer } from "./testContainer";

const connectionString = process.env.DATABASE_URL;

test(
  "PostgreSQL migration and health smoke test",
  { skip: !connectionString },
  async (t) => {
    const schema = `smoke_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString });
    const pool = new Pool({
      connectionString,
      options: `-c search_path=${schema}`,
    });
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await Promise.all([migrate(pool), migrate(pool)]);
      await migrate(pool);
      const database = new MockDatabase(pool);
      t.after(() => database.restore());

      const tables = await pool.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
        [schema],
      );
      assert.deepEqual(
        tables.rows.map((row) => row.table_name),
        [
          "households",
          "schema_migrations",
          "todo_items",
          "todo_lists",
          "user_settings",
          "users",
        ],
      );
      const migrations = await pool.query(
        "SELECT version, name FROM schema_migrations ORDER BY version",
      );
      assert.deepEqual(migrations.rows, [
        { version: 1, name: "households" },
        { version: 2, name: "users" },
        { version: 3, name: "household-owner" },
        { version: 4, name: "todo" },
        { version: 5, name: "user-settings" },
      ]);

      const id = randomUUID();
      await pool.query(
        "INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)",
        [id, "Home", "Europe/London"],
      );
      await assert.rejects(
        pool.query(
          "INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)",
          [id, "Other", "UTC"],
        ),
      );
      await assert.rejects(
        pool.query(
          "INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)",
          [randomUUID(), "  ", "UTC"],
        ),
      );
      await assert.rejects(
        pool.query(
          "INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)",
          [randomUUID(), "Home", ""],
        ),
      );
      await assert.rejects(
        pool.query(
          "INSERT INTO households (id, name, timezone) VALUES ($1, $2, $3)",
          [randomUUID(), null, "UTC"],
        ),
      );

      const repository = new PostgresUserRepository();
      const auth = new AuthService(
        repository,
        "test-secret-with-at-least-32-characters",
      );
      const data = {
        email: "A@example.com",
        password: "correct horse battery",
        displayName: "Ada",
        role: "admin" as const,
        householdId: id,
      };
      const user = await auth.createUser(data);
      assert.equal(user.householdId, id);
      assert.equal(user.email, "a@example.com");
      assert(!("passwordHash" in user));
      assert.deepEqual(await repository.findById(user.id), user);
      assert(await auth.login(data.email, data.password));
      await assert.rejects(auth.createUser(data));
      await assert.rejects(
        auth.createUser({
          ...data,
          email: "other@example.com",
          householdId: randomUUID(),
        }),
      );
      await pool.query("DELETE FROM households WHERE id = $1", [id]);
      assert.equal((await repository.findById(user.id))?.householdId, null);

      const app = createApp(createTestContainer());
      app.listen(0, "127.0.0.1");
      await once(app, "listening");
      try {
        const address = app.address();
        assert(address && typeof address !== "string");
        const response = await fetch(
          `http://127.0.0.1:${address.port}/api/health`,
        );
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          status: "ok",
          database: "ok",
        });
      } finally {
        await new Promise<void>((resolve, reject) =>
          app.close((error) => (error ? reject(error) : resolve())),
        );
      }
    } finally {
      await pool.end();
      try {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await admin.end();
      }
    }
  },
);
