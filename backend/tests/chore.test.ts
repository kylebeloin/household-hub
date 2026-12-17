import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app";
import { Tokens } from "../src/container";
import { migrate } from "../src/db/migrate";
import {
  ChoreAssignment,
  ChoreSchedule,
  type IChore,
  type IChoreDefinition,
  type IChoreOccurrence,
  type IDueChore,
} from "../src/models/chore";
import { PostgresHouseholdRepository } from "../src/repositories/household";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import { MockAuthService } from "../src/services/auth/AuthService.mock";
import { chorePlanner, choreInputSchema } from "../src/services/chore";
import { HouseholdService } from "../src/services/household";
import { createTestContainer } from "./testContainer";
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

const [ann, ben, cat] = ["a", "b", "c"].map(
  (letter) => `0000000${letter}-0000-4000-8000-000000000000`,
);

const definition = (
  overrides: Partial<IChoreDefinition> = {},
): IChoreDefinition => ({
  schedule: ChoreSchedule.Fixed,
  rrule: "FREQ=WEEKLY;BYDAY=MO",
  intervalDays: null,
  startsOn: "2026-12-01",
  assignment: ChoreAssignment.Rotate,
  assigneeUserId: null,
  rotationUserIds: [ann, ben, cat],
  ...overrides,
});

const occurrence = (
  dueDate: string,
  assigneeUserId: string | null,
): IChoreOccurrence => ({
  id: randomUUID(),
  choreId: randomUUID(),
  assigneeUserId,
  dueDate,
  status: "open",
  resolvedAt: null,
  resolvedBy: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
});

test("chore planner: first occurrence starts no earlier than today and on the rule", () => {
  // 2026-12-01 is a Tuesday; the first Monday on or after today (Thu 3rd) is the 7th.
  assert.deepEqual(chorePlanner.first(definition(), "2026-12-03"), {
    dueDate: "2026-12-07",
    assigneeUserId: ann,
  });
  assert.deepEqual(
    chorePlanner.first(
      definition({
        schedule: ChoreSchedule.Once,
        rrule: null,
        startsOn: "2026-12-20",
        assignment: ChoreAssignment.Fixed,
        assigneeUserId: ben,
        rotationUserIds: [],
      }),
      "2026-12-03",
    ),
    { dueDate: "2026-12-20", assigneeUserId: ben },
  );
  assert.equal(
    chorePlanner.first(
      definition({ rrule: "FREQ=WEEKLY;BYDAY=MO;UNTIL=20261205" }),
      "2026-12-03",
    ),
    null,
  );
});

test("chore planner: next rotates, rolls a late fixed chore forward and counts after-completion from today", () => {
  const fixed = definition();
  assert.deepEqual(
    chorePlanner.next(fixed, occurrence("2026-12-07", ann), "2026-12-07"),
    { dueDate: "2026-12-14", assigneeUserId: ben },
  );
  // Done nine days late: no backlog, just the next Monday after today.
  assert.deepEqual(
    chorePlanner.next(fixed, occurrence("2026-12-07", cat), "2026-12-16"),
    { dueDate: "2026-12-21", assigneeUserId: ann },
  );
  // Someone who left the rotation hands it to its first member.
  assert.equal(
    chorePlanner.next(
      fixed,
      occurrence("2026-12-07", randomUUID()),
      "2026-12-07",
    )?.assigneeUserId,
    ann,
  );
  const interval = definition({
    schedule: ChoreSchedule.AfterCompletion,
    rrule: null,
    intervalDays: 3,
    assignment: ChoreAssignment.Fixed,
    rotationUserIds: [],
  });
  assert.deepEqual(
    chorePlanner.next(interval, occurrence("2026-12-01", null), "2026-12-05"),
    { dueDate: "2026-12-08", assigneeUserId: null },
  );
  assert.equal(
    chorePlanner.next(
      definition({ schedule: ChoreSchedule.Once, rrule: null }),
      occurrence("2026-12-01", ann),
      "2026-12-01",
    ),
    null,
  );
});

test("chore planner: replan keeps the open date unless the schedule changed, and keeps a still-rotating assignee", () => {
  const before = definition();
  const open = occurrence("2026-12-14", ben);
  assert.deepEqual(
    chorePlanner.replan(
      before,
      definition({ rotationUserIds: [cat, ben] }),
      open,
      "2026-12-08",
    ),
    { dueDate: "2026-12-14", assigneeUserId: ben },
  );
  assert.deepEqual(
    chorePlanner.replan(
      before,
      definition({ rotationUserIds: [cat] }),
      open,
      "2026-12-08",
    ),
    { dueDate: "2026-12-14", assigneeUserId: cat },
  );
  assert.deepEqual(
    chorePlanner.replan(
      before,
      definition({ rrule: "FREQ=WEEKLY;BYDAY=WE" }),
      open,
      "2026-12-08",
    ),
    { dueDate: "2026-12-09", assigneeUserId: ben },
  );
  // A finished one-off stays finished when only its title or assignee changes.
  const once = definition({ schedule: ChoreSchedule.Once, rrule: null });
  assert.equal(chorePlanner.replan(once, once, null, "2026-12-08"), null);
});

test("chore schema enforces schedule and assignment combinations", () => {
  const valid = {
    title: " Bins ",
    schedule: "fixed",
    rrule: "freq=weekly;byday=mo",
    startsOn: "2026-12-01",
    assignment: "rotate",
    rotationUserIds: [ann.toUpperCase(), ben],
  };
  assert.deepEqual(choreInputSchema.parse(valid), {
    title: "Bins",
    points: 0,
    schedule: "fixed",
    rrule: "FREQ=WEEKLY;BYDAY=MO",
    intervalDays: null,
    startsOn: "2026-12-01",
    assignment: "rotate",
    assigneeUserId: null,
    rotationUserIds: [ann, ben],
  });
  for (const body of [
    { ...valid, rrule: null },
    { ...valid, intervalDays: 3 },
    { ...valid, schedule: "once" },
    { ...valid, rotationUserIds: [] },
    { ...valid, rotationUserIds: [ann, ann] },
    { ...valid, assigneeUserId: ann },
    { ...valid, assignment: "fixed" },
    { ...valid, rrule: "FREQ=HOURLY" },
    { ...valid, points: -1 },
    { ...valid, startsOn: "Dec 1" },
    { ...valid, extra: true },
  ]) {
    assert(!choreInputSchema.safeParse(body).success, JSON.stringify(body));
  }
  assert(
    choreInputSchema.safeParse({
      title: "Water plants",
      schedule: "after_completion",
      intervalDays: 3,
      startsOn: "2026-12-01",
      assignment: "fixed",
      assigneeUserId: null,
    }).success,
  );
});

test(
  "PostgreSQL chores rotate, show only when due, resolve, undo and stay within the household",
  { skip: !connectionString },
  () =>
    withTestSchema("chore", async (pool) => {
      await migrate(pool);
      const auth = new AuthService(
        new PostgresUserRepository(),
        "test-secret-with-at-least-32-characters",
      );
      const createUser = (email: string, householdId: string | null = null) =>
        auth.createUser({
          email,
          role: "admin",
          householdId,
          displayName: email,
          password: "correct horse battery",
        });
      const actor = await createUser("actor@example.com");
      const outsider = await createUser("outsider@example.com");
      const households = new HouseholdService(
        new PostgresHouseholdRepository(),
      );
      const [household] = await households.create(actor.id, {
        name: "Home",
        timezone: "UTC",
      });
      assert(household);
      await households.create(outsider.id, { name: "Other", timezone: "UTC" });
      const member = await createUser("member@example.com", household.id);

      const user = {
        id: actor.id,
        householdId: household.id,
        email: "actor@example.com",
        displayName: "Actor",
        role: "admin" as const,
        createdAt: new Date().toISOString(),
        settings: {
          color: null,
          avatarUrl: null,
          timezone: null,
          hiddenCalendarIds: [],
        },
      };
      const app = createApp(
        createTestContainer().singleton(
          Tokens.auth,
          () =>
            new MockAuthService({
              login: async () => null,
              currentSession: async (token) =>
                token === "actor" ? { user, expiresAt: 2_000_000_000 } : null,
              changePassword: async () => {
                throw new Error("Unexpected password change");
              },
              revokeSessions: async () => {
                throw new Error("Unexpected session revocation");
              },
            }),
        ),
      );
      const today = Temporal.Now.plainDateISO("UTC");
      const day = (offset: number) => today.add({ days: offset }).toString();

      await withServer(app, async (root) => {
        const base = `${root}/api/chores`;
        const request = (path = "", method = "GET", body?: unknown) =>
          fetch(base + path, {
            method,
            headers: {
              cookie: "session=actor",
              "content-type": "application/json",
            },
            body: body === undefined ? undefined : JSON.stringify(body),
          });
        const json = async <T>(response: Response, status = 200) => {
          assert.equal(response.status, status);
          return (await response.json()) as T;
        };
        const due = async () =>
          (await json<IDueChore[]>(await request("/due"))).map((chore) => [
            chore.title,
            chore.dueDate,
            chore.assigneeUserId,
          ]);

        assert.equal((await fetch(base)).status, 401);
        assert.deepEqual(await json(await request()), []);

        const dishes = await json<IChore>(
          await request("", "POST", {
            title: "Dishes",
            points: 5,
            schedule: "fixed",
            rrule: "FREQ=DAILY",
            startsOn: day(-3),
            assignment: "rotate",
            rotationUserIds: [actor.id, member.id],
          }),
          201,
        );
        assert.equal(dishes.next?.dueDate, day(0));
        assert.equal(dishes.next?.assigneeUserId, actor.id);
        await json(
          await request("", "POST", {
            title: "Bins",
            schedule: "once",
            startsOn: day(2),
            assignment: "fixed",
            assigneeUserId: member.id,
          }),
          201,
        );
        for (const body of [
          {
            title: "X",
            schedule: "once",
            startsOn: day(0),
            assignment: "fixed",
            assigneeUserId: outsider.id,
          },
          {
            title: "X",
            schedule: "once",
            startsOn: day(0),
            assignment: "rotate",
            rotationUserIds: [actor.id, randomUUID()],
          },
        ]) {
          assert.equal((await request("", "POST", body)).status, 422);
        }
        assert.equal(
          (
            await request("", "POST", {
              title: "X",
              schedule: "fixed",
              startsOn: day(0),
              assignment: "fixed",
            })
          ).status,
          400,
        );

        // Bins is not due for two days, so only Dishes shows.
        assert.deepEqual(await due(), [["Dishes", day(0), actor.id]]);

        const occurrenceId = dishes.next?.id ?? "";
        const done = await json<IChoreOccurrence>(
          await request(`/occurrences/${occurrenceId}/complete`, "POST"),
        );
        assert.equal(done.status, "done");
        assert.equal(done.resolvedBy, actor.id);
        assert.deepEqual(await due(), []);
        const completedToday = await json<IDueChore[]>(
          await request("/due?includeCompleted=true"),
        );
        assert.deepEqual(
          completedToday.map((entry) => [entry.id, entry.status]),
          [[occurrenceId, "done"]],
        );
        assert.deepEqual(
          await json(await request("/due?includeCompleted=false")),
          [],
        );
        assert.equal(
          (await request("/due?includeCompleted=invalid")).status,
          400,
        );
        assert.equal(
          (await request("/due?includeCompleted=true&includeCompleted=false"))
            .status,
          400,
        );

        await pool.query(
          "UPDATE chore_occurrences SET resolved_at = now() - interval '2 days' WHERE id = $1",
          [occurrenceId],
        );
        assert.deepEqual(
          await json(await request("/due?includeCompleted=true")),
          [],
        );
        await pool.query(
          "UPDATE chore_occurrences SET resolved_at = now() WHERE id = $1",
          [occurrenceId],
        );
        const [listed] = (await json<IChore[]>(await request())).filter(
          (chore) => chore.id === dishes.id,
        );
        assert.equal(listed.next?.dueDate, day(1));
        assert.equal(listed.next?.assigneeUserId, member.id);
        assert.equal(
          (await request(`/occurrences/${occurrenceId}/complete`, "POST"))
            .status,
          409,
        );

        // Undo puts it back and drops the occurrence it opened.
        const reopened = await json<IChoreOccurrence>(
          await request(`/occurrences/${occurrenceId}/reopen`, "POST"),
        );
        assert.equal(reopened.status, "open");
        assert.deepEqual(await due(), [["Dishes", day(0), actor.id]]);
        assert.deepEqual(
          (
            await json<IDueChore[]>(await request("/due?includeCompleted=true"))
          ).map((entry) => [entry.id, entry.status]),
          [[occurrenceId, "open"]],
        );
        assert.equal(
          (await request(`/occurrences/${occurrenceId}/reopen`, "POST")).status,
          409,
        );
        const skipped = await json<IChoreOccurrence>(
          await request(`/occurrences/${occurrenceId}/skip`, "POST"),
        );
        assert.equal(skipped.status, "skipped");
        assert.deepEqual(
          await json(await request("/due?includeCompleted=true")),
          [],
        );
        const history = await json<IChoreOccurrence[]>(
          await request(`/${dishes.id}/history`),
        );
        assert.deepEqual(
          history.map((entry) => [entry.id, entry.status]),
          [[occurrenceId, "skipped"]],
        );

        // Editing the rotation keeps the open date and moves the turn to a remaining member.
        const edited = await json<IChore>(
          await request(`/${dishes.id}`, "PUT", {
            title: "Dishes",
            points: 5,
            schedule: "fixed",
            rrule: "FREQ=DAILY",
            startsOn: day(-3),
            assignment: "rotate",
            rotationUserIds: [actor.id],
          }),
        );
        assert.deepEqual(edited.rotationUserIds, [actor.id]);
        assert.equal(edited.next?.dueDate, day(1));
        assert.equal(edited.next?.assigneeUserId, actor.id);

        for (const id of [randomUUID()]) {
          assert.equal((await request(`/${id}`, "DELETE")).status, 404);
          assert.equal(
            (await request(`/occurrences/${id}/complete`, "POST")).status,
            404,
          );
          assert.equal((await request(`/${id}/history`)).status, 404);
        }
        assert.equal((await request("/bad", "DELETE")).status, 400);

        assert.equal((await request(`/${dishes.id}`, "DELETE")).status, 204);
        assert.deepEqual(
          (await json<IChore[]>(await request())).map((chore) => chore.title),
          ["Bins"],
        );
        assert.equal(
          (
            await pool.query(
              "SELECT 1 FROM chore_occurrences WHERE chore_id = $1 AND status = 'open'",
              [dishes.id],
            )
          ).rowCount,
          0,
        );
      });

      for (const sql of [
        "INSERT INTO chore_occurrences (chore_id, due_date, status) SELECT id, now(), 'done' FROM chores LIMIT 1",
        "INSERT INTO chore_occurrences (chore_id, due_date) SELECT id, now() FROM chores WHERE title = 'Bins'",
        "UPDATE chores SET rrule = 'FREQ=DAILY' WHERE title = 'Bins'",
      ]) {
        await assert.rejects(pool.query(sql));
      }
    }),
);
