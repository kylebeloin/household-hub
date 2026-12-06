import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { Pool } from "pg";
import { createApp } from "../src/app";
import { migrate } from "../src/db/migrate";
import { initialHouseholdsMigration } from "../src/db/migrations/001-households";
import { usersMigration } from "../src/db/migrations/002-users";
import { Tokens } from "../src/container";
import { MockDatabase } from "../src/db/Database.mock";
import { ForbiddenError, NotFoundError } from "../src/errors";
import { PostgresHouseholdRepository } from "../src/repositories/household";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import { MockAuthService } from "../src/services/auth/AuthService.mock";
import {
  HouseholdService,
  householdInputSchema,
} from "../src/services/household";
import { createTestContainer } from "./test-container";

const connectionString = process.env.DATABASE_URL;
const password = "correct horse battery";

test("validates household names and time zones", () => {
  for (const timezone of ["UTC", "Europe/London", "America/New_York"]) {
    assert(householdInputSchema.safeParse({ name: "Home", timezone }).success);
  }
  for (const timezone of ["", "Not/A_Zone", "   ", "+01:00", "-0530"]) {
    assert(!householdInputSchema.safeParse({ name: "Home", timezone }).success);
  }
  assert(
    !householdInputSchema.safeParse({ name: " ", timezone: "UTC" }).success,
  );
});

test(
  "migration preserves existing households without assigning an owner",
  { skip: !connectionString },
  async () => {
    const schema = `household_upgrade_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString });
    const pool = new Pool({
      connectionString,
      options: `-c search_path=${schema}`,
    });
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await pool.query(initialHouseholdsMigration.sql);
      await pool.query(usersMigration.sql);
      await pool.query(
        `CREATE TABLE schema_migrations (version integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`,
      );
      await pool.query(
        "INSERT INTO schema_migrations (version, name) VALUES (1, 'households'), (2, 'users')",
      );
      const householdId = randomUUID();
      const userId = randomUUID();
      await pool.query(
        "INSERT INTO households (id, name, timezone) VALUES ($1, 'Home', 'UTC')",
        [householdId],
      );
      await pool.query(
        "INSERT INTO users (id, household_id, email, display_name, role, password_hash) VALUES ($1, $2, 'a@example.com', 'A', 'admin', 'hash')",
        [userId, householdId],
      );
      await migrate(pool);
      const result = await pool.query(
        "SELECT owner_user_id FROM households WHERE id = $1",
        [householdId],
      );
      assert.equal(result.rows[0].owner_user_id, null);
      const settings = await pool.query(
        `SELECT u.id, s.color, s.timezone FROM users u
         LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = $1`,
        [userId],
      );
      assert.deepEqual(settings.rows, [
        { id: userId, color: null, timezone: null },
      ]);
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

test(
  "household endpoints enforce fresh membership and roles and preserve atomicity",
  { skip: !connectionString },
  async () => {
    const schema = `household_test_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString });
    const pool = new Pool({
      connectionString,
      options: `-c search_path=${schema}`,
    });
    let database: MockDatabase | undefined;
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await migrate(pool);
      database = new MockDatabase(pool);
      const users = new PostgresUserRepository();
      const auth = new AuthService(
        users,
        "test-secret-with-at-least-32-characters",
      );
      const service = new HouseholdService(new PostgresHouseholdRepository());
      const owner = await auth.createUser({
        email: "owner@example.com",
        password,
        displayName: "Owner",
        role: "admin",
        householdId: null,
      });
      const outsider = await auth.createUser({
        email: "other@example.com",
        password,
        displayName: "Other",
        role: "admin",
        householdId: null,
      });
      const login = await auth.login(owner.email, password);
      assert(login);
      const staleAuth = new MockAuthService(auth);
      const app = createApp(
        createTestContainer()
          .singleton(Tokens.auth, () => staleAuth)
          .singleton(Tokens.households, () => service),
      );
      app.listen(0, "127.0.0.1");
      await once(app, "listening");
      try {
        const address = app.address();
        assert(address && typeof address !== "string");
        const base = `http://127.0.0.1:${address.port}/api/household`;
        const request = (
          path = "",
          method = "GET",
          body?: unknown,
          expected?: string,
        ) =>
          fetch(base + path, {
            method,
            headers: {
              cookie: `session=${login.token}`,
              "content-type": "application/json",
              ...(expected === undefined ? {} : { "x-household-id": expected }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
          });
        assert.equal((await fetch(base)).status, 401);
        assert.equal((await request()).status, 404);
        assert.equal(
          (
            await request("", "POST", {
              name: "Home",
              timezone: "Invalid/Zone",
            })
          ).status,
          400,
        );
        assert.equal((await request("", "PUT")).status, 405);
        const created = await request("", "POST", {
          name: " Home ",
          timezone: "Europe/London",
        });
        assert.equal(created.status, 201);
        const household = (await created.json()) as {
          id: string;
          name: string;
          timezone: string;
          ownerUserId: string;
        };
        assert.deepEqual(household, {
          id: household.id,
          name: "Home",
          timezone: "Europe/London",
          ownerUserId: owner.id,
        });
        assert.equal(
          (await users.findById(owner.id))?.householdId,
          household.id,
        );
        assert.equal(
          (await request("", "POST", { name: "Other", timezone: "UTC" }))
            .status,
          409,
        );
        const memberResponse = await request("/members", "POST", {
          email: " MEMBER@Example.com ",
          displayName: " Member ",
          password,
        });
        assert.equal(memberResponse.status, 201);
        const member = (await memberResponse.json()) as {
          id: string;
          email: string;
          displayName: string;
          role: string;
        };
        assert.deepEqual(member, {
          id: member.id,
          email: "member@example.com",
          displayName: "Member",
          role: "member",
          settings: { color: null, avatarUrl: null, timezone: null },
        });
        assert(await auth.login(member.email, password));
        const duplicate = await request("/members", "POST", {
          email: "member@example.com",
          displayName: "Duplicate",
          password,
        });
        assert.equal(duplicate.status, 409);
        assert.deepEqual(await duplicate.json(), { error: "Conflict" });
        assert.equal(
          (
            await request("/members", "POST", {
              email: "bad",
              displayName: "X",
              password,
            })
          ).status,
          400,
        );
        const members = (await (await request("/members")).json()) as {
          id: string;
        }[];
        assert.deepEqual(
          members.map((item) => item.id).sort(),
          [owner.id, member.id].sort(),
        );
        assert.equal(
          (
            await request(
              "/members",
              "GET",
              undefined,
              household.id.toUpperCase(),
            )
          ).status,
          200,
        );
        assert.equal(
          (await request("/members", "GET", undefined, "invalid")).status,
          400,
        );
        assert.equal(
          (await request("", "PATCH", { name: "Bad" }, "invalid")).status,
          400,
        );
        assert.equal(
          (await request("", "DELETE", undefined, "invalid")).status,
          400,
        );
        assert.equal(
          (
            await request(
              "/members",
              "POST",
              { email: "bad@example.com", displayName: "Bad", password },
              "invalid",
            )
          ).status,
          400,
        );
        const other = await service.create(outsider.id, {
          name: "Other",
          timezone: "UTC",
        });
        const [otherHousehold] = other;
        assert(otherHousehold);
        await pool.query("UPDATE users SET household_id = $1 WHERE id = $2", [
          otherHousehold.id,
          owner.id,
        ]);
        const mismatches = [
          await request("/members", "GET", undefined, household.id),
          await request("", "PATCH", { name: "Wrong household" }, household.id),
          await request(
            "/members",
            "POST",
            { email: "wrong@example.com", displayName: "Wrong", password },
            household.id,
          ),
          await request("", "DELETE", undefined, household.id),
        ];
        for (const mismatch of mismatches) {
          assert.equal(mismatch.status, 409);
          assert.deepEqual(await mismatch.json(), {
            error: "Household changed",
            code: "HOUSEHOLD_CONTEXT_CHANGED",
          });
        }
        assert.deepEqual(await service.get(outsider.id), other);
        assert.equal((await service.listMembers(outsider.id))[0]?.length, 2);
        await pool.query("UPDATE users SET household_id = $1 WHERE id = $2", [
          household.id,
          owner.id,
        ]);
        assert.deepEqual(await service.delete(outsider.id, otherHousehold.id), [
          null,
          null,
        ]);
        assert.equal(
          (await request("", "PATCH", { name: "Header match" }, household.id))
            .status,
          200,
        );
        assert.equal(
          (await request("", "PATCH", { name: "Updated", timezone: "UTC" }))
            .status,
          200,
        );
        const partial = await request("", "PATCH", { name: "Renamed" });
        assert.equal(partial.status, 200);
        assert.deepEqual(await partial.json(), {
          ...household,
          name: "Renamed",
          timezone: "UTC",
        });
        assert.equal((await request("", "PATCH", {})).status, 400);
        assert.deepEqual(await service.get(outsider.id), [
          null,
          new NotFoundError(),
        ]);
        staleAuth.staleSession = { token: login.token, user: owner };
        await pool.query("UPDATE users SET role = 'member' WHERE id = $1", [
          owner.id,
        ]);
        assert.equal(
          (await request("", "PATCH", { timezone: "Europe/Paris" })).status,
          200,
        );
        assert.equal(
          (
            await request("/members", "POST", {
              email: "third@example.com",
              displayName: "Third",
              password,
            })
          ).status,
          201,
        );
        assert.equal((await request("", "DELETE")).status, 403);
        await pool.query(
          "UPDATE households SET owner_user_id = $1 WHERE id = $2",
          [member.id, household.id],
        );
        assert.equal(
          (await request("", "PATCH", { name: "Denied", timezone: "UTC" }))
            .status,
          403,
        );
        assert.equal(
          (
            await request("/members", "POST", {
              email: "denied@example.com",
              displayName: "X",
              password,
            })
          ).status,
          403,
        );
        assert.equal((await request("", "DELETE")).status, 403);
        await pool.query(
          "UPDATE households SET owner_user_id = $1 WHERE id = $2",
          [owner.id, household.id],
        );
        await pool.query(
          "UPDATE users SET role = 'admin', household_id = NULL WHERE id = $1",
          [owner.id],
        );
        assert.equal((await request()).status, 404);
        assert.equal((await request("/members")).status, 404);
        assert.equal(
          (await request("/members", "GET", undefined, household.id)).status,
          409,
        );
        await pool.query("UPDATE users SET household_id = $1 WHERE id = $2", [
          household.id,
          owner.id,
        ]);
        assert.equal((await request("", "DELETE")).status, 204);
        assert.equal((await users.findById(member.id))?.householdId, null);
        assert.equal((await users.findById(owner.id))?.householdId, null);

        await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [
          owner.id,
        ]);
        await pool.query(`CREATE FUNCTION reject_assignment() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN IF NEW.household_id IS NOT NULL THEN RAISE EXCEPTION 'rejected'; END IF; RETURN NEW; END $$`);
        await pool.query(
          "CREATE TRIGGER reject_assignment BEFORE UPDATE OF household_id ON users FOR EACH ROW EXECUTE FUNCTION reject_assignment()",
        );
        assert.equal(
          (await request("", "POST", { name: "Rollback", timezone: "UTC" }))
            .status,
          500,
        );
        const count = await pool.query(
          "SELECT count(*)::int AS count FROM households",
        );
        assert.equal(count.rows[0].count, 0);
      } finally {
        await new Promise<void>((resolve, reject) =>
          app.close((error) => (error ? reject(error) : resolve())),
        );
      }
    } finally {
      await database?.restore();
      await pool.end();
      try {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await admin.end();
      }
    }
  },
);

test("deadlocks retry whole transactions with fresh authorization and a strict bound", async (t) => {
  const actor = randomUUID();
  const household = randomUUID();
  let attempts = 0;
  let rollbacks = 0;
  let releases = 0;
  let revoke = false;
  let alwaysDeadlock = false;
  const database = new MockDatabase({
    async connect() {
      attempts++;
      return {
        async query(sql: string) {
          if (sql === "ROLLBACK") {
            rollbacks++;
            return { rows: [] };
          }
          if (sql.includes("FROM users")) {
            return {
              rows: [
                {
                  household_id: household,
                  role: revoke && attempts > 1 ? "member" : "admin",
                },
              ],
            };
          }
          if (sql.includes("SELECT owner_user_id"))
            return { rows: [{ owner_user_id: randomUUID() }] };
          if (
            sql.startsWith("UPDATE households") &&
            (alwaysDeadlock || attempts === 1)
          ) {
            throw Object.assign(new Error("deadlock"), { code: "40P01" });
          }
          if (sql.startsWith("UPDATE households")) {
            return {
              rows: [
                {
                  id: household,
                  name: "Home",
                  timezone: "UTC",
                  owner_user_id: actor,
                },
              ],
            };
          }
          return { rows: [] };
        },
        release() {
          releases++;
        },
      } as never;
    },
  });
  t.after(() => database.restore());
  const repository = new PostgresHouseholdRepository();
  assert((await repository.update(actor, { name: "Home" }, household))[0]);
  assert.equal(attempts, 2);
  assert.equal(rollbacks, 1);
  assert.equal(releases, 2);
  attempts = 0;
  revoke = true;
  assert.deepEqual(
    await repository.update(actor, { name: "Home" }, household),
    [null, new ForbiddenError()],
  );
  assert.equal(attempts, 2);
  attempts = 0;
  revoke = false;
  alwaysDeadlock = true;
  await assert.rejects(repository.update(actor, { name: "Home" }, household), {
    code: "40P01",
  });
  assert.equal(attempts, 3);
  assert.equal(rollbacks, 5);
  assert.equal(releases, 7);
});

test(
  "only an admin member can delete a household",
  { skip: !connectionString },
  async () => {
    const schema = `household_delete_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString });
    const pool = new Pool({
      connectionString,
      options: `-c search_path=${schema}`,
    });
    let database: MockDatabase | undefined;
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await migrate(pool);
      database = new MockDatabase(pool);
      const auth = new AuthService(
        new PostgresUserRepository(),
        "test-secret-with-at-least-32-characters",
      );
      const service = new HouseholdService(new PostgresHouseholdRepository());
      const owner = await auth.createUser({
        email: "owner@example.com",
        password,
        displayName: "Owner",
        role: "admin",
        householdId: null,
      });
      const [household] = await service.create(owner.id, {
        name: "Home",
        timezone: "UTC",
      });
      assert(household);
      const member = await auth.createUser({
        email: "member@example.com",
        password,
        displayName: "Member",
        role: "member",
        householdId: household.id,
      });
      const ownerLogin = await auth.login(owner.email, password);
      const memberLogin = await auth.login(member.email, password);
      assert(ownerLogin && memberLogin);
      const app = createApp(createTestContainer());
      app.listen(0, "127.0.0.1");
      await once(app, "listening");
      try {
        const address = app.address();
        assert(address && typeof address !== "string");
        const remove = (token?: string) =>
          fetch(`http://127.0.0.1:${address.port}/api/household`, {
            method: "DELETE",
            headers: token ? { cookie: `session=${token}` } : {},
          });
        assert.equal((await remove()).status, 401);
        assert.equal((await remove(memberLogin.token)).status, 403);
        assert.deepEqual(await service.get(owner.id), [household, null]);
        assert.equal((await remove(ownerLogin.token)).status, 204);
        assert.deepEqual(await service.get(owner.id), [
          null,
          new NotFoundError(),
        ]);
        assert.equal((await remove(ownerLogin.token)).status, 404);
      } finally {
        await new Promise<void>((resolve, reject) =>
          app.close((error) => (error ? reject(error) : resolve())),
        );
      }
    } finally {
      await database?.restore();
      await pool.end();
      try {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await admin.end();
      }
    }
  },
);
