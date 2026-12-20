import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app";
import { Tokens } from "../src/container";
import { migrate } from "../src/db/migrate";
import { PostgresUserRepository } from "../src/repositories/user";
import { seedHousehold } from "../src/seed/seedHousehold";
import { AuthService } from "../src/services/auth";
import { createTestContainer } from "./testContainer";
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

/** Tables the development seed leaves empty on purpose, with the reason. */
const seedExemptTables: Record<string, string> = {
  schema_migrations: "migration bookkeeping, not feature data",
  jobs: "worker queue state, created at runtime",
  calendar_subscriptions: "needs a real external iCalendar feed URL",
  calendar_subscription_attendees: "belongs to calendar_subscriptions",
};

test(
  "PostgreSQL migration and health smoke test",
  { skip: !connectionString },
  () =>
    withTestSchema("smoke", async (pool, schema) => {
      await Promise.all([migrate(pool), migrate(pool)]);
      await migrate(pool);

      const tables = await pool.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
        [schema],
      );
      assert.deepEqual(
        tables.rows.map((row) => row.table_name),
        [
          "calendar_subscription_attendees",
          "calendar_subscriptions",
          "calendars",
          "chore_occurrences",
          "chore_rotation_members",
          "chores",
          "event_attendees",
          "event_exceptions",
          "events",
          "grocery_items",
          "grocery_lists",
          "households",
          "jobs",
          "schema_migrations",
          "todo_items",
          "todo_lists",
          "user_calendar_preferences",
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
        { version: 5, name: "user-settings" },
        { version: 6, name: "todo" },
        { version: 7, name: "calendar" },
        { version: 8, name: "calendar-recurrence" },
        { version: 9, name: "grocery" },
        { version: 10, name: "chores" },
        { version: 11, name: "jobs" },
        { version: 12, name: "calendar-subscriptions" },
        { version: 13, name: "calendar-subscription-attendees" },
        { version: 14, name: "account-security" },
        { version: 15, name: "todo-lists" },
        { version: 16, name: "job-correlation" },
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

      await withServer(createApp(createTestContainer()), async (base) => {
        const response = await fetch(`${base}/api/health`);
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          status: "ok",
          database: "ok",
        });
      });
    }),
);

test(
  "development seed fills every feature table and the to-do lists",
  { skip: !connectionString },
  () =>
    withTestSchema("seed", async (pool, schema) => {
      await migrate(pool);
      const container = createTestContainer();
      try {
        await seedHousehold({
          auth: container.resolve(AuthService),
          households: container.resolve(Tokens.households),
          userSettings: container.resolve(Tokens.userSettings),
          calendars: container.resolve(Tokens.calendars),
          calendarEvents: container.resolve(Tokens.calendarEvents),
          todos: container.resolve(Tokens.todos),
          groceries: container.resolve(Tokens.groceries),
          chores: container.resolve(Tokens.chores),
          db: pool,
        });

        const { rows } = await pool.query<{
          name: string;
          is_default: boolean;
        }>(
          `SELECT l.name, l.is_default
           FROM todo_lists l JOIN todo_items i ON i.list_id = l.id
           GROUP BY l.id
           ORDER BY l.is_default DESC, l.name`,
        );
        assert.deepEqual(rows, [
          { name: "General", is_default: true },
          { name: "Home upkeep", is_default: false },
          { name: "Travel", is_default: false },
        ]);

        const tables = await pool.query<{ table_name: string }>(
          "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
          [schema],
        );
        const empty: string[] = [];
        for (const { table_name: table } of tables.rows) {
          if (table in seedExemptTables) continue;
          const { rows: found } = await pool.query(
            `SELECT 1 FROM "${table}" LIMIT 1`,
          );
          if (found.length === 0) empty.push(table);
        }
        assert.deepEqual(
          empty,
          [],
          "Seed these tables in seedHousehold.ts or add them to seedExemptTables with a reason",
        );
      } finally {
        await container.dispose();
      }
    }),
);
