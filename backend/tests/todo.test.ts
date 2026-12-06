import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { Pool } from "pg";
import { createApp } from "../src/app";
import { Tokens } from "../src/container";
import { MockDatabase } from "../src/db/Database.mock";
import { migrate } from "../src/db/migrate";
import { initialHouseholdsMigration } from "../src/db/migrations/001-households";
import { usersMigration } from "../src/db/migrations/002-users";
import { householdOwnerMigration } from "../src/db/migrations/003-household-owner";
import { todoMigration } from "../src/db/migrations/004-todo";
import type { ITodoItem } from "../src/models/todo";
import { PostgresHouseholdRepository } from "../src/repositories/household";
import {
  PostgresTodoRepository,
  type ITodoRepository,
} from "../src/repositories/todo";
import { MockTodoRepository } from "../src/repositories/todo/TodoRepository.mock";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import { MockAuthService } from "../src/services/auth/AuthService.mock";
import { HouseholdService } from "../src/services/household";
import {
  todoInputSchema,
  todoUpdateSchema,
  TodoService,
} from "../src/services/todo";
import { createTestContainer } from "./testContainer";

const connectionString = process.env.DATABASE_URL;

test("todo schemas validate trimmed titles, UUID assignees and nonempty partial updates", () => {
  assert.deepEqual(todoInputSchema.parse({ title: " Buy milk " }), {
    title: "Buy milk",
  });
  assert(
    todoInputSchema.safeParse({ title: "x".repeat(200), assigneeUserId: null })
      .success,
  );
  for (const body of [
    { title: "" },
    { title: " " },
    { title: "x".repeat(201) },
    { title: "X", assigneeUserId: "bad" },
    { title: "X", completed: true },
  ]) {
    assert(!todoInputSchema.safeParse(body).success);
  }
  for (const body of [
    {},
    { title: null },
    { completed: "yes" },
    { createdBy: randomUUID() },
  ]) {
    assert(!todoUpdateSchema.safeParse(body).success);
  }
});

async function exerciseEndpoints(
  repository: ITodoRepository,
  actorId: string,
  memberId: string,
  outsiderId: string,
  householdId: string,
  moveActor: (householdId: string | null) => Promise<void>,
): Promise<void> {
  const user = {
    id: actorId,
    householdId,
    email: "owner@example.com",
    displayName: "Owner",
    role: "member" as const,
    createdAt: new Date().toISOString(),
    settings: { color: null, avatarUrl: null, timezone: null },
  };
  const auth = new MockAuthService({
    login: async () => null,
    currentUser: async (token) => (token === "actor" ? user : null),
  });
  const app = createApp(
    createTestContainer()
      .singleton(Tokens.auth, () => auth)
      .singleton(Tokens.todoRepository, () => repository),
  );
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  try {
    const address = app.address();
    assert(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}/api/todos`;
    const request = (
      path = "",
      method = "GET",
      body?: unknown,
      expected?: string,
    ) =>
      fetch(base + path, {
        method,
        headers: {
          cookie: "session=actor",
          "content-type": "application/json",
          ...(expected === undefined ? {} : { "x-household-id": expected }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    assert.equal((await fetch(base)).status, 401);
    assert.deepEqual(await (await request()).json(), []);
    for (const query of [
      "?status=invalid",
      "?assignee=other",
      "?status=open&status=done",
      "?assignee[]=me",
      "?extra=x",
    ]) {
      assert.equal((await request(query)).status, 400);
    }
    for (const body of [
      { title: " " },
      { title: "x".repeat(201) },
      { title: "X", assigneeUserId: "not-uuid" },
      { title: "X", createdBy: memberId },
    ]) {
      assert.equal((await request("", "POST", body)).status, 400);
    }
    for (const assigneeUserId of [outsiderId, randomUUID()]) {
      assert.equal(
        (await request("", "POST", { title: "X", assigneeUserId })).status,
        422,
      );
    }
    const response = await request(
      "",
      "POST",
      { title: " Milk ", assigneeUserId: actorId },
      householdId.toUpperCase(),
    );
    assert.equal(response.status, 201);
    const item = (await response.json()) as ITodoItem;
    assert.deepEqual(item, {
      id: item.id,
      listId: item.listId,
      title: "Milk",
      assigneeUserId: actorId,
      createdBy: actorId,
      completedAt: null,
      completedBy: null,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
    assert(!Number.isNaN(Date.parse(item.createdAt)));
    assert(!Number.isNaN(Date.parse(item.updatedAt)));
    const unassigned = (await (
      await request("", "POST", { title: "Bread" })
    ).json()) as ITodoItem;
    const assigned = (await (
      await request("", "POST", { title: "Eggs", assigneeUserId: memberId })
    ).json()) as ITodoItem;
    const ids = async (query: string) =>
      ((await (await request(query)).json()) as ITodoItem[]).map(
        (value) => value.id,
      );
    assert.deepEqual(await ids("?assignee=me"), [item.id]);
    assert.deepEqual(await ids("?assignee=unassigned"), [unassigned.id]);
    assert.equal((await ids("")).length, 3);
    const before = await ids("");
    assert.equal(
      (await request(`/${item.id}`, "PATCH", { assigneeUserId: outsiderId }))
        .status,
      422,
    );
    assert.deepEqual(await ids(""), before);
    const outsiderItem = await new TodoService(repository).create(outsiderId, {
      title: "Private",
    });
    assert.equal(outsiderItem[1], null);
    assert(outsiderItem[0]);
    for (const id of [outsiderItem[0].id, randomUUID()]) {
      assert.equal(
        (await request(`/${id}`, "PATCH", { assigneeUserId: outsiderId }))
          .status,
        404,
      );
      assert.equal((await request(`/${id}`, "DELETE")).status, 404);
    }
    assert.equal((await request("/bad", "PATCH", { title: "X" })).status, 400);
    assert.equal((await request("/bad", "DELETE")).status, 400);
    assert.equal((await request(`/${item.id}`, "PATCH", {})).status, 400);
    let changed = (await (
      await request(`/${item.id}`, "PATCH", { completed: true })
    ).json()) as ITodoItem;
    assert(changed.completedAt);
    assert.equal(changed.completedBy, actorId);
    assert.deepEqual(await ids("?status=done&assignee=me"), [item.id]);
    assert.equal((await ids("")).length, 2);
    const repeated = (await (
      await request(`/${item.id}`, "PATCH", { completed: true })
    ).json()) as ITodoItem;
    assert.equal(repeated.completedAt, changed.completedAt);
    changed = (await (
      await request(`/${item.id}`, "PATCH", {
        completed: false,
        title: " Oat milk ",
        assigneeUserId: null,
      })
    ).json()) as ITodoItem;
    assert.equal(changed.title, "Oat milk");
    assert.equal(changed.assigneeUserId, null);
    assert.equal(changed.completedAt, null);
    assert.equal(changed.completedBy, null);
    assert.deepEqual(await ids("?status=done"), []);
    for (const method of ["POST", "PATCH", "DELETE", "GET"]) {
      const path: string =
        method === "PATCH" || method === "DELETE" ? `/${item.id}` : "";
      const body =
        method === "POST" || method === "PATCH"
          ? { title: "Changed" }
          : undefined;
      const stale = await request(path, method, body, randomUUID());
      assert.equal(stale.status, 409);
      assert.deepEqual(await stale.json(), {
        error: "Household changed",
        code: "HOUSEHOLD_CONTEXT_CHANGED",
      });
      assert.equal((await request(path, method, body, "invalid")).status, 400);
    }
    assert.equal((await ids("")).length, 3);
    const removed = await request(
      `/${assigned.id}`,
      "DELETE",
      undefined,
      householdId,
    );
    assert.equal(removed.status, 204);
    assert.equal(await removed.text(), "");
    assert.equal((await request(`/${assigned.id}`, "DELETE")).status, 404);
    await moveActor(null);
    assert.equal((await request()).status, 404);
    assert.equal((await request("", "POST", { title: "X" })).status, 404);
    assert.equal(
      (await request(`/${item.id}`, "PATCH", { completed: true })).status,
      404,
    );
    assert.equal((await request(`/${item.id}`, "DELETE")).status, 404);
    await moveActor(householdId);
  } finally {
    await new Promise<void>((resolve, reject) =>
      app.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

test("todo endpoints with an in-memory repository enforce membership, filters and stale context", async () => {
  const repository = new MockTodoRepository();
  const householdId = randomUUID();
  const otherHouseholdId = randomUUID();
  repository.addHousehold(householdId);
  repository.addHousehold(otherHouseholdId);
  const actorId = randomUUID();
  const memberId = randomUUID();
  const outsiderId = randomUUID();
  for (const [id, household] of [
    [actorId, householdId],
    [memberId, householdId],
    [outsiderId, otherHouseholdId],
  ]) {
    repository.users.set(id, { householdId: household, role: "member" });
  }
  await exerciseEndpoints(
    repository,
    actorId,
    memberId,
    outsiderId,
    householdId,
    async (id) => {
      repository.users.set(actorId, { householdId: id, role: "member" });
    },
  );
});

test(
  "PostgreSQL todo migration backfills lists and repositories enforce household isolation",
  { skip: !connectionString },
  async () => {
    const schema = `todo_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString });
    const pool = new Pool({
      connectionString,
      options: `-c search_path=${schema}`,
    });
    let database: MockDatabase | undefined;
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await pool.query(initialHouseholdsMigration.sql);
      await pool.query(usersMigration.sql);
      await pool.query(householdOwnerMigration.sql);
      const legacyId = randomUUID();
      await pool.query(
        "INSERT INTO households (id, name, timezone) VALUES ($1, 'Legacy', 'UTC')",
        [legacyId],
      );
      await pool.query(todoMigration.sql);
      assert.equal(
        (
          await pool.query(
            "SELECT id FROM todo_lists WHERE household_id = $1",
            [legacyId],
          )
        ).rowCount,
        1,
      );
      await pool.query(
        "CREATE TABLE schema_migrations (version integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
      );
      await pool.query(
        "INSERT INTO schema_migrations (version, name) VALUES (1,'households'),(2,'users'),(3,'household-owner'),(4,'todo')",
      );
      await migrate(pool);
      database = new MockDatabase(pool);
      const auth = new AuthService(
        new PostgresUserRepository(),
        "test-secret-with-at-least-32-characters",
      );
      const createUser = (
        email: string,
        role: "admin" | "member" = "member",
        householdId: string | null = null,
      ) =>
        auth.createUser({
          email,
          role,
          householdId,
          displayName: email,
          password: "correct horse battery",
        });
      const actor = await createUser("actor@example.com", "admin");
      const outsider = await createUser("outsider@example.com", "admin");
      const households = new HouseholdService(
        new PostgresHouseholdRepository(),
      );
      const [household, householdError] = await households.create(actor.id, {
        name: "Home",
        timezone: "UTC",
      });
      assert.equal(householdError, null);
      assert(household);
      const [other, otherError] = await households.create(outsider.id, {
        name: "Other",
        timezone: "UTC",
      });
      assert.equal(otherError, null);
      assert(other);
      const member = await createUser(
        "member@example.com",
        "member",
        household.id,
      );
      assert.equal(
        (
          await pool.query(
            "SELECT id FROM todo_lists WHERE household_id = $1",
            [household.id],
          )
        ).rowCount,
        1,
      );
      await exerciseEndpoints(
        new PostgresTodoRepository(),
        actor.id,
        member.id,
        outsider.id,
        household.id,
        async (id) => {
          await pool.query("UPDATE users SET household_id = $1 WHERE id = $2", [
            id,
            actor.id,
          ]);
        },
      );
      const listId = (
        await pool.query<{ id: string }>(
          "SELECT id FROM todo_lists WHERE household_id = $1",
          [household.id],
        )
      ).rows[0].id;
      await assert.rejects(
        pool.query("INSERT INTO todo_lists (household_id) VALUES ($1)", [
          household.id,
        ]),
      );
      const todos = new TodoService(new PostgresTodoRepository());
      const [item, itemError] = await todos.create(actor.id, {
        title: "Assigned",
        assigneeUserId: member.id,
      });
      assert.equal(itemError, null);
      assert(item);
      await pool.query("DELETE FROM users WHERE id = $1", [member.id]);
      assert.equal(
        (
          await pool.query(
            "SELECT assignee_user_id FROM todo_items WHERE id = $1",
            [item.id],
          )
        ).rows[0].assignee_user_id,
        null,
      );
      for (const sql of [
        "UPDATE todo_items SET title = '  ' WHERE id = $1",
        "UPDATE todo_items SET title = ' padded ' WHERE id = $1",
        "UPDATE todo_items SET title = repeat('x', 201) WHERE id = $1",
        "UPDATE todo_items SET completed_at = now() WHERE id = $1",
        "UPDATE todo_items SET completed_by = created_by WHERE id = $1",
      ]) {
        await assert.rejects(pool.query(sql, [item.id]));
      }
      await pool.query("DELETE FROM households WHERE id = $1", [household.id]);
      assert.equal(
        (
          await pool.query("SELECT id FROM todo_items WHERE list_id = $1", [
            listId,
          ])
        ).rowCount,
        0,
      );
      assert.equal(
        (await pool.query("SELECT id FROM todo_lists WHERE id = $1", [listId]))
          .rowCount,
        0,
      );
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
