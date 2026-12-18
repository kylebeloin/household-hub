import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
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
import { createTestContainer } from "./testContainer";
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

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
  () =>
    withTestSchema("household_upgrade", async (pool) => {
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
    }),
);

test(
  "household endpoints enforce fresh membership and roles and preserve atomicity",
  { skip: !connectionString },
  () =>
    withTestSchema("household_test", async (pool) => {
      await migrate(pool);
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
      await withServer(app, async (root) => {
        const base = `${root}/api/household`;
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
          settings: {
            color: null,
            avatarUrl: null,
            timezone: null,
            hiddenCalendarIds: [],
          },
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
      });
    }),
);

test(
  "member security enforces permissions, revokes sessions and detaches active associations",
  { skip: !connectionString },
  () =>
    withTestSchema("member_security", async (pool) => {
      await migrate(pool);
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
      const [household] = await service.create(owner.id, {
        name: "Home",
        timezone: "UTC",
      });
      assert(household);
      const [member] = await service.addMember(owner.id, {
        email: "member@example.com",
        password,
        displayName: "Member",
      });
      assert(member);
      const login = await auth.login(member.email, password);
      assert(login);
      const app = createApp(
        createTestContainer().singleton(Tokens.auth, () => auth),
      );
      const ownerLogin = await auth.login(owner.email, password);
      assert(ownerLogin);
      await withServer(app, async (root) => {
        const request = (
          id: string,
          method: string,
          body?: unknown,
          token = ownerLogin.token,
          householdId = household.id,
        ) =>
          fetch(`${root}/api/household/members/${id}`, {
            method,
            headers: {
              cookie: `session=${token}`,
              "content-type": "application/json",
              "x-household-id": householdId,
            },
            body: body === undefined ? undefined : JSON.stringify(body),
          });
        assert.equal(
          (await request(member.id, "PATCH", { role: "admin" }, login.token))
            .status,
          403,
        );
        assert.equal(
          (
            await request(
              member.id,
              "PATCH",
              { role: "admin" },
              ownerLogin.token,
              randomUUID(),
            )
          ).status,
          409,
        );
        assert.equal((await request(owner.id, "DELETE")).status, 409);
        assert.equal(
          (
            await request(member.id, "PATCH", {
              displayName: "Renamed",
              role: "admin",
            })
          ).status,
          204,
        );
        assert.equal(await auth.currentSession(login.token), null);
        const promoted = await auth.login(member.email, password);
        assert(promoted);
        await pool.query("UPDATE users SET role = 'member' WHERE id = $1", [
          owner.id,
        ]);
        assert.equal(
          (await request(member.id, "PATCH", { role: "member" })).status,
          403,
        );
        assert.equal(
          (
            await request(`${member.id}/password`, "POST", {
              password: "new temporary password",
            })
          ).status,
          403,
        );
        await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [
          owner.id,
        ]);
        assert.equal(
          (
            await request(`${member.id}/password`, "POST", {
              password: "new temporary password",
            })
          ).status,
          204,
        );
        assert.equal(await auth.currentSession(promoted.token), null);
        assert.equal(await auth.login(member.email, password), null);
        const resetLogin = await auth.login(
          member.email,
          "new temporary password",
        );
        assert(resetLogin);

        const list = randomUUID(),
          todo = randomUUID(),
          completedTodo = randomUUID(),
          chore = randomUUID(),
          sharedChore = randomUUID(),
          occurrence = randomUUID(),
          history = randomUUID(),
          calendar = randomUUID(),
          event = randomUUID(),
          subscription = randomUUID();
        await pool.query(
          "INSERT INTO todo_lists (id, household_id, name) VALUES ($1, $2, 'Garden')",
          [list, household.id],
        );
        await pool.query(
          "INSERT INTO todo_items (id, list_id, title, assignee_user_id, created_by) VALUES ($1, $2, 'Task', $3, $3)",
          [todo, list, member.id],
        );
        await pool.query(
          "INSERT INTO todo_items (id, list_id, title, assignee_user_id, created_by, completed_at, completed_by) VALUES ($1, $2, 'Done', $3, $3, now(), $3)",
          [completedTodo, list, member.id],
        );
        await pool.query(
          "INSERT INTO chores (id, household_id, title, schedule, starts_on, assignment, created_by) VALUES ($1, $2, 'Chore', 'once', current_date, 'rotate', $3)",
          [chore, household.id, owner.id],
        );
        await pool.query(
          "INSERT INTO chore_rotation_members (chore_id, user_id, position) VALUES ($1, $2, 0)",
          [chore, member.id],
        );
        await pool.query(
          "INSERT INTO chores (id, household_id, title, schedule, starts_on, assignment, created_by) VALUES ($1, $2, 'Shared', 'once', current_date, 'rotate', $3)",
          [sharedChore, household.id, owner.id],
        );
        await pool.query(
          "INSERT INTO chore_rotation_members (chore_id, user_id, position) VALUES ($1, $2, 0), ($1, $3, 1)",
          [sharedChore, member.id, owner.id],
        );
        await pool.query(
          "INSERT INTO chore_occurrences (id, chore_id, assignee_user_id, due_date) VALUES ($1, $2, $3, current_date)",
          [occurrence, chore, member.id],
        );
        await pool.query(
          "INSERT INTO chore_occurrences (id, chore_id, assignee_user_id, due_date, status, resolved_at, resolved_by) VALUES ($1, $2, $3, current_date - 1, 'done', now(), $3)",
          [history, chore, member.id],
        );
        await pool.query(
          "INSERT INTO calendars (id, household_id, owner_user_id, name, color) VALUES ($1, $2, $3, 'Calendar', '#123456')",
          [calendar, household.id, member.id],
        );
        await pool.query(
          "INSERT INTO events (id, calendar_id, title, all_day, start_date, end_date, timezone) VALUES ($1, $2, 'Event', true, current_date, current_date + 1, 'UTC')",
          [event, calendar],
        );
        await pool.query(
          "INSERT INTO event_attendees (event_id, user_id) VALUES ($1, $2)",
          [event, member.id],
        );
        await pool.query(
          "INSERT INTO calendar_subscriptions (id, calendar_id, encrypted_url) VALUES ($1, $2, $3)",
          [subscription, calendar, Buffer.from("sealed")],
        );
        await pool.query(
          "INSERT INTO calendar_subscription_attendees (subscription_id, user_id) VALUES ($1, $2)",
          [subscription, member.id],
        );
        await pool.query(`CREATE FUNCTION reject_calendar_clear() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'rejected'; END $$`);
        await pool.query(
          "CREATE TRIGGER reject_calendar_clear BEFORE UPDATE ON calendars FOR EACH ROW EXECUTE FUNCTION reject_calendar_clear()",
        );
        assert.equal((await request(member.id, "DELETE")).status, 500);
        assert(await auth.currentSession(resetLogin.token));
        assert.equal(
          (await users.findById(member.id))?.householdId,
          household.id,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT assignee_user_id FROM todo_items WHERE id = $1",
              [todo],
            )
          ).rows[0].assignee_user_id,
          member.id,
        );
        await pool.query("DROP TRIGGER reject_calendar_clear ON calendars");
        assert.equal((await request(member.id, "DELETE")).status, 204);
        assert.equal(await auth.currentSession(resetLogin.token), null);
        assert.equal((await users.findById(member.id))?.householdId, null);
        assert.equal(
          (
            await pool.query(
              "SELECT assignee_user_id FROM todo_items WHERE id = $1",
              [todo],
            )
          ).rows[0].assignee_user_id,
          null,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT assignee_user_id FROM chore_occurrences WHERE id = $1",
              [occurrence],
            )
          ).rows[0].assignee_user_id,
          null,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT count(*)::int AS n FROM chore_rotation_members WHERE chore_id = $1",
              [chore],
            )
          ).rows[0].n,
          0,
        );
        // An emptied rotation becomes unassigned; one with members left stays a rotation.
        assert.deepEqual(
          (
            await pool.query(
              "SELECT id, assignment, assignee_user_id FROM chores WHERE id = ANY($1) ORDER BY id = $2 DESC",
              [[chore, sharedChore], chore],
            )
          ).rows,
          [
            { id: chore, assignment: "fixed", assignee_user_id: null },
            { id: sharedChore, assignment: "rotate", assignee_user_id: null },
          ],
        );
        assert.equal(
          (
            await pool.query(
              "SELECT owner_user_id FROM calendars WHERE id = $1",
              [calendar],
            )
          ).rows[0].owner_user_id,
          null,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT count(*)::int AS n FROM event_attendees WHERE event_id = $1",
              [event],
            )
          ).rows[0].n,
          0,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT count(*)::int AS n FROM calendar_subscription_attendees WHERE subscription_id = $1",
              [subscription],
            )
          ).rows[0].n,
          0,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT created_by FROM todo_items WHERE id = $1",
              [todo],
            )
          ).rows[0].created_by,
          member.id,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT assignee_user_id FROM todo_items WHERE id = $1",
              [completedTodo],
            )
          ).rows[0].assignee_user_id,
          member.id,
        );
        const reopenedTodo = await fetch(`${root}/api/todos/${completedTodo}`, {
          method: "PATCH",
          headers: {
            cookie: `session=${ownerLogin.token}`,
            "x-household-id": household.id,
            "content-type": "application/json",
          },
          body: JSON.stringify({ completed: false }),
        });
        assert.equal(reopenedTodo.status, 200);
        assert.equal(
          ((await reopenedTodo.json()) as { assigneeUserId: string | null })
            .assigneeUserId,
          null,
        );
        assert.equal(
          (
            await pool.query(
              "SELECT assignee_user_id FROM chore_occurrences WHERE id = $1",
              [history],
            )
          ).rows[0].assignee_user_id,
          member.id,
        );
        const reopened = await fetch(
          `${root}/api/chores/occurrences/${history}/reopen`,
          {
            method: "POST",
            headers: {
              cookie: `session=${ownerLogin.token}`,
              "x-household-id": household.id,
            },
          },
        );
        assert.equal(reopened.status, 200);
        assert.equal(
          ((await reopened.json()) as { assigneeUserId: string | null })
            .assigneeUserId,
          null,
        );
      });
    }),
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
  () =>
    withTestSchema("household_delete", async (pool) => {
      await migrate(pool);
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
      await withServer(createApp(createTestContainer()), async (base) => {
        const remove = (token?: string) =>
          fetch(`${base}/api/household`, {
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
      });
    }),
);
