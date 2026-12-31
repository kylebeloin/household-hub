import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app";
import { Tokens } from "../src/container";
import { migrate } from "../src/db/migrate";
import { initialHouseholdsMigration } from "../src/db/migrations/001-households";
import { usersMigration } from "../src/db/migrations/002-users";
import { todoMigration } from "../src/db/migrations/006-todo";
import { todoListsMigration } from "../src/db/migrations/015-todo-lists";
import type { ITodoItem, ITodoList } from "../src/models/todo";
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
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

test("todo schemas validate trimmed titles, UUIDs and nonempty partial updates", () => {
  assert.deepEqual(todoInputSchema.parse({ title: " Buy milk " }), {
    title: "Buy milk",
  });
  assert(
    todoInputSchema.safeParse({ title: "x".repeat(200), assigneeUserId: null })
      .success,
  );
  const listId = randomUUID();
  assert.equal(
    todoInputSchema.parse({ title: "X", listId: listId.toUpperCase() }).listId,
    listId,
  );
  assert.equal(todoUpdateSchema.parse({ listId }).listId, listId);
  for (const body of [
    { title: "" },
    { title: " " },
    { title: "x".repeat(201) },
    { title: "X", assigneeUserId: "bad" },
    { title: "X", listId: "bad" },
    { title: "X", listId: null },
    { title: "X", completed: true },
    { title: "X", dueAt: "2026-05-14" },
    { title: "X", dueAt: "2026-05-14T17:00:00" },
    { title: "X", dueAt: "0000-05-14T17:00:00Z" },
  ]) {
    assert(!todoInputSchema.safeParse(body).success);
  }
  for (const body of [
    {},
    { title: null },
    { completed: "yes" },
    { listId: null },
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
  backdateCompletion: (itemId: string) => Promise<void>,
): Promise<void> {
  const user = {
    id: actorId,
    householdId,
    email: "owner@example.com",
    displayName: "Owner",
    role: "member" as const,
    createdAt: new Date().toISOString(),
    settings: {
      color: null,
      avatarUrl: null,
      timezone: null,
      hiddenCalendarIds: [],
    },
  };
  const auth = new MockAuthService({
    login: async () => null,
    currentSession: async (token) =>
      token === "actor" ? { user, expiresAt: 2_000_000_000 } : null,
    changePassword: async () => {
      throw new Error("Unexpected password change");
    },
    revokeSessions: async () => {
      throw new Error("Unexpected session revocation");
    },
  });
  const app = createApp(
    createTestContainer()
      .singleton(Tokens.auth, () => auth)
      .singleton(Tokens.todoRepository, () => repository),
  );
  await withServer(app, async (root) => {
    const base = `${root}/api/todos`;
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
    assert.equal((await fetch(`${base}/lists`)).status, 401);
    assert.equal(
      (await fetch(`${base}/lists`, { method: "POST" })).status,
      401,
    );
    for (const body of [
      { name: " " },
      { name: "\u0000Garden" },
      { name: "Garden\u0000tools" },
      { name: "Garden\u0000" },
      { name: "x".repeat(201) },
      { name: "Work", isDefault: true },
      { name: "Work", householdId: randomUUID() },
    ]) {
      assert.equal((await request("/lists", "POST", body)).status, 400);
    }
    assert.equal(
      (await request("/lists", "POST", { name: "Work" }, randomUUID())).status,
      409,
    );
    const created = await request(
      "/lists",
      "POST",
      { name: "  Work  " },
      householdId,
    );
    assert.equal(created.status, 201);
    const work = (await created.json()) as ITodoList;
    assert.equal(work.name, "Work");
    assert.equal(work.householdId, householdId);
    assert.equal(work.isDefault, false);
    for (const name of [" work ", "GENERAL"]) {
      const duplicate = await request("/lists", "POST", { name });
      assert.equal(duplicate.status, 409);
      assert.deepEqual(await duplicate.json(), {
        error: "A to-do list with that name already exists",
        code: "TODO_LIST_NAME_TAKEN",
      });
    }
    const [otherWork, otherError] = await repository.createList(
      outsiderId,
      randomUUID(),
      { name: "Work" },
    );
    assert.equal(otherError, null);
    assert(otherWork);
    assert.notEqual(otherWork.householdId, householdId);
    const listResponse = await request("/lists", "GET", undefined, householdId);
    assert.equal(listResponse.status, 200);
    const lists = (await listResponse.json()) as ITodoList[];
    assert.deepEqual(
      lists.map(({ name, isDefault }) => [name, isDefault]),
      [
        ["General", true],
        ["bills", false],
        ["Garden", false],
        ["Work", false],
      ],
    );
    assert.deepEqual(lists.at(-1), work);
    const rename = (id: string, name: string, expected = householdId) =>
      request(`/lists/${id}`, "PATCH", { name }, expected);
    assert.equal((await rename("invalid", "Plans")).status, 400);
    assert.equal((await rename(work.id, " ")).status, 400);
    assert.equal((await rename(work.id, "Plans\u0000now")).status, 400);
    assert.equal((await rename(otherWork.id, "Plans")).status, 404);
    assert.equal((await rename(work.id, "Plans", randomUUID())).status, 409);
    const protectedList = await rename(lists[0].id, "Plans");
    assert.equal(protectedList.status, 409);
    assert.deepEqual(await protectedList.json(), {
      error: "The default to-do list cannot be changed",
      code: "DEFAULT_TODO_LIST",
    });
    const duplicateName = await rename(work.id, " GARDEN ");
    assert.equal(duplicateName.status, 409);
    assert.deepEqual(await duplicateName.json(), {
      error: "A to-do list with that name already exists",
      code: "TODO_LIST_NAME_TAKEN",
    });
    assert.deepEqual(await (await request("/lists")).json(), lists);
    assert.equal((await rename(work.id, "WORK")).status, 200);
    const renamedResponse = await rename(work.id, "  Art  ");
    assert.equal(renamedResponse.status, 200);
    const renamed = (await renamedResponse.json()) as ITodoList;
    assert.deepEqual(renamed, {
      ...work,
      name: "Art",
      updatedAt: renamed.updatedAt,
    });
    assert(!Number.isNaN(Date.parse(renamed.updatedAt)));
    assert.deepEqual(await (await request("/lists")).json(), [
      lists[0],
      renamed,
      lists[1],
      lists[2],
    ]);
    const removeList = (id: string, expected = householdId) =>
      request(`/lists/${id}`, "DELETE", undefined, expected);
    assert.equal((await removeList("invalid")).status, 400);
    assert.equal((await removeList(otherWork.id)).status, 404);
    assert.equal((await removeList(lists[0].id)).status, 409);
    assert.equal((await removeList(work.id, randomUUID())).status, 409);
    const deleted = await removeList(work.id);
    assert.equal(deleted.status, 204);
    assert.equal(await deleted.text(), "");
    assert.equal((await removeList(work.id)).status, 404);
    assert.deepEqual(await (await request("/lists")).json(), lists.slice(0, 3));
    for (const list of lists) {
      assert.equal(list.householdId, householdId);
      assert(!Number.isNaN(Date.parse(list.createdAt)));
      assert(!Number.isNaN(Date.parse(list.updatedAt)));
    }
    assert.equal(new Set(lists.map((list) => list.id)).size, lists.length);
    assert.equal(
      (await request("/lists", "GET", undefined, randomUUID())).status,
      409,
    );
    assert.equal(
      (await request("/lists", "GET", undefined, "invalid")).status,
      400,
    );
    assert.deepEqual(await (await request()).json(), []);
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
    for (const listId of [otherWork.id, randomUUID()]) {
      assert.equal(
        (await request("", "POST", { title: "X", listId })).status,
        404,
      );
    }
    const explicit = await request("", "POST", {
      title: "Plants",
      listId: lists[2].id.toUpperCase(),
    });
    assert.equal(explicit.status, 201);
    const explicitItem = (await explicit.json()) as ITodoItem;
    assert.equal(explicitItem.listId, lists[2].id);
    assert.equal((await request(`/${explicitItem.id}`, "DELETE")).status, 204);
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
      listId: lists[0].id,
      title: "Milk",
      assigneeUserId: actorId,
      dueAt: null,
      createdBy: actorId,
      completedAt: null,
      completedBy: null,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
    assert(!Number.isNaN(Date.parse(item.createdAt)));
    assert(!Number.isNaN(Date.parse(item.updatedAt)));
    const dated = (await (
      await request("", "POST", {
        title: "Rent",
        dueAt: "2026-05-14T17:00:00Z",
      })
    ).json()) as ITodoItem;
    assert.equal(dated.dueAt, "2026-05-14T17:00:00.000Z");
    const patchDated = async (body: unknown) =>
      (await (
        await request(`/${dated.id}`, "PATCH", body)
      ).json()) as ITodoItem;
    assert.equal((await patchDated({ title: "Rent!" })).dueAt, dated.dueAt);
    assert.equal(
      (await patchDated({ dueAt: "2026-06-01T09:30:00Z" })).dueAt,
      "2026-06-01T09:30:00.000Z",
    );
    assert.equal((await patchDated({ dueAt: null })).dueAt, null);
    assert.equal((await request(`/${dated.id}`, "DELETE")).status, 204);
    const unassigned = (await (
      await request("", "POST", { title: "Bread" })
    ).json()) as ITodoItem;
    const assigned = (await (
      await request("", "POST", { title: "Eggs", assigneeUserId: memberId })
    ).json()) as ITodoItem;
    const ids = async () =>
      ((await (await request()).json()) as ITodoItem[])
        .map((value) => value.id)
        .sort();
    const before = await ids();
    assert.deepEqual(before, [item.id, unassigned.id, assigned.id].sort());
    assert.equal(
      (await request(`/${item.id}`, "PATCH", { assigneeUserId: outsiderId }))
        .status,
      422,
    );
    assert.deepEqual(await ids(), before);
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
    assert.deepEqual(await ids(), before);
    const repeated = (await (
      await request(`/${item.id}`, "PATCH", { completed: true })
    ).json()) as ITodoItem;
    assert.equal(repeated.completedAt, changed.completedAt);
    for (const listId of [otherWork.id, randomUUID()]) {
      assert.equal(
        (await request(`/${item.id}`, "PATCH", { listId })).status,
        404,
      );
    }
    const moveResponse = await request(`/${item.id}`, "PATCH", {
      listId: lists[2].id.toUpperCase(),
    });
    assert.equal(moveResponse.status, 200);
    const moved = (await moveResponse.json()) as ITodoItem;
    assert.deepEqual(moved, {
      ...repeated,
      listId: lists[2].id,
      updatedAt: moved.updatedAt,
    });
    assert.equal(
      (await request(`/${item.id}`, "PATCH", { listId: "bad" })).status,
      400,
    );
    await backdateCompletion(item.id);
    assert.deepEqual(await ids(), [unassigned.id, assigned.id].sort());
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
    assert.deepEqual(await ids(), before);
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
    assert.equal((await ids()).length, 3);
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
    assert.equal((await request("/lists")).status, 404);
    assert.equal((await request()).status, 404);
    assert.equal((await request("", "POST", { title: "X" })).status, 404);
    assert.equal(
      (await request(`/${item.id}`, "PATCH", { completed: true })).status,
      404,
    );
    assert.equal((await request(`/${item.id}`, "DELETE")).status, 404);
    await moveActor(householdId);
  });
}

test("mock lists are stable, ordered and scope item operations to the household", async () => {
  const repository = new MockTodoRepository();
  const householdId = randomUUID();
  const actor = randomUUID();
  const outsider = randomUUID();
  repository.users.set(actor, { householdId, role: "member" });
  repository.users.set(outsider, { householdId: randomUUID(), role: "member" });
  const [initial] = await repository.listLists(actor);
  assert(initial);
  const general = initial[0];
  const garden = randomUUID();
  for (const [id, name] of [
    [garden, "Garden"],
    [randomUUID(), "bills"],
  ]) {
    repository.lists.set(id, { ...general, id, name, isDefault: false });
  }
  const [lists] = await repository.listLists(actor);
  assert.deepEqual(
    lists?.map((list) => list.name),
    ["General", "bills", "Garden"],
  );
  assert.deepEqual(lists?.[0], general);
  const [other] = await repository.listLists(outsider);
  assert.equal(other?.length, 1);
  assert.notEqual(other?.[0].id, general.id);

  const id = randomUUID();
  const [item] = await repository.create(actor, id, { title: "Water plants" });
  assert(item);
  assert.equal(item.listId, general.id);
  repository.items.set(id, { ...item, listId: garden });
  assert.deepEqual(await repository.list(outsider), [[], null]);
  assert((await repository.update(outsider, id, { completed: true }))[1]);
  assert((await repository.delete(outsider, id))[1]);
  assert.deepEqual(await repository.list(actor), [
    [{ ...item, listId: garden }],
    null,
  ]);
  assert.equal(
    (await repository.update(actor, id, { completed: true }))[1],
    null,
  );
  assert.deepEqual(await repository.delete(actor, id), [null, null]);
});

test("todo endpoints with an in-memory repository enforce membership, recent completions and stale context", async () => {
  const repository = new MockTodoRepository();
  const householdId = randomUUID();
  const otherHouseholdId = randomUUID();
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
  const now = new Date().toISOString();
  for (const name of ["Garden", "bills"]) {
    const id = randomUUID();
    repository.lists.set(id, {
      id,
      householdId,
      name,
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    });
  }
  const [otherLists] = await repository.listLists(outsiderId);
  assert(otherLists?.length);
  await exerciseEndpoints(
    repository,
    actorId,
    memberId,
    outsiderId,
    householdId,
    async (id) => {
      repository.users.set(actorId, { householdId: id, role: "member" });
    },
    async (itemId) => {
      const item = repository.items.get(itemId);
      assert(item);
      item.completedAt = new Date(Date.now() - 2 * 86_400_000).toISOString();
    },
  );
});

test(
  "migration preserves completed items and fills households without lists",
  { skip: !connectionString },
  () =>
    withTestSchema("todo_upgrade", async (pool) => {
      await pool.query(initialHouseholdsMigration.sql);
      await pool.query(usersMigration.sql);
      await pool.query(todoMigration.sql);
      await pool.query(`
        INSERT INTO households (id, name, timezone)
          VALUES (gen_random_uuid(), 'Home', 'UTC'), (gen_random_uuid(), 'Empty', 'UTC');
        INSERT INTO users (id, household_id, email, password_hash, display_name, role)
          SELECT gen_random_uuid(), id, 'test@example.com', 'unused', 'Test', 'member'
          FROM households WHERE name = 'Home';
        INSERT INTO todo_lists (household_id) SELECT household_id FROM users;
        INSERT INTO todo_items (id, list_id, title, assignee_user_id, created_by, completed_at, completed_by)
          SELECT gen_random_uuid(), l.id, 'Done', u.id, u.id, now(), u.id
          FROM todo_lists l JOIN users u USING (household_id);
      `);
      const before = await pool.query("SELECT * FROM todo_items");
      assert.equal(before.rowCount, 1);
      await pool.query(todoListsMigration.sql);
      assert.deepEqual(
        (await pool.query("SELECT * FROM todo_items")).rows,
        before.rows,
      );
      assert.equal(
        (
          await pool.query(
            "SELECT DISTINCT household_id FROM todo_lists WHERE is_default AND name = 'General'",
          )
        ).rowCount,
        2,
      );
    }),
);

test(
  "PostgreSQL supports multiple household lists and enforces household isolation",
  { skip: !connectionString },
  () =>
    withTestSchema("todo", async (pool) => {
      await migrate(pool);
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
      const defaults = await pool.query<{ id: string }>(
        "SELECT id FROM todo_lists WHERE household_id = $1 AND is_default AND name = 'General'",
        [household.id],
      );
      assert.equal(defaults.rowCount, 1);
      const listId = defaults.rows[0].id;
      await pool.query(
        "INSERT INTO todo_lists (household_id, name) VALUES ($1, 'Garden'), ($1, 'bills')",
        [household.id],
      );
      for (const sql of [
        "INSERT INTO todo_lists (household_id, name) VALUES ($1, 'garden')",
        "INSERT INTO todo_lists (household_id, name, is_default) VALUES ($1, 'General', true)",
        "UPDATE todo_lists SET name = 'Other' WHERE household_id = $1 AND is_default",
        "UPDATE todo_lists SET is_default = false WHERE household_id = $1 AND is_default",
        "DELETE FROM todo_lists WHERE household_id = $1 AND is_default",
      ]) {
        await assert.rejects(pool.query(sql, [household.id]), {
          code: /^235(05|14)$/,
        });
      }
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
        async (itemId) => {
          await pool.query(
            "UPDATE todo_items SET completed_at = now() - interval '2 days' WHERE id = $1",
            [itemId],
          );
        },
      );
      const todos = new TodoService(new PostgresTodoRepository());
      for (const [index, [first, second]] of [
        ["Garden", "garden"],
        ["Garden", "orchard"],
        ["\u0130", "i"],
        ["\u039f\u03a3", "\u03bf\u03c2"],
        ["\u00c9", "\u00e9"],
      ].entries()) {
        const existingName = `${first} unicode ${index}`;
        const otherName = `${second} unicode ${index}`;
        const comparison = await pool.query<{ same: boolean }>(
          "SELECT lower($1::text) = lower($2::text) AS same",
          [existingName, otherName],
        );
        const same = comparison.rows[0].same;
        const [existing, existingError] = await todos.createList(actor.id, {
          name: existingName,
        });
        assert.equal(existingError, null);
        assert(existing);
        const [candidate, candidateError] = await todos.createList(actor.id, {
          name: otherName,
        });
        if (same) {
          assert.equal(candidateError?.code, "TODO_LIST_NAME_TAKEN");
          assert.equal(candidate, null);
        } else {
          assert.equal(candidateError, null);
          assert(candidate);
          assert.deepEqual(await todos.deleteList(actor.id, candidate.id), [
            null,
            null,
          ]);
        }
        const [target, targetError] = await todos.createList(actor.id, {
          name: `Rename candidate ${index}`,
        });
        assert.equal(targetError, null);
        assert(target);
        const [renamed, renameError] = await todos.renameList(
          actor.id,
          target.id,
          {
            name: otherName,
          },
        );
        if (same) {
          assert.equal(renameError?.code, "TODO_LIST_NAME_TAKEN");
          assert.equal(renamed, null);
        } else {
          assert.equal(renameError, null);
          assert.equal(renamed?.name, otherName);
        }
      }
      const [garden] = (
        await pool.query<{ id: string }>(
          "SELECT id FROM todo_lists WHERE household_id = $1 AND name = 'Garden'",
          [household.id],
        )
      ).rows;
      await pool.query(
        `INSERT INTO todo_items (id, list_id, title, created_by, assignee_user_id, completed_at, completed_by)
         VALUES (gen_random_uuid(), $1, 'Open', $2, $2, NULL, NULL),
                (gen_random_uuid(), $1, 'Old', $2, $2, now() - interval '3 days', $2)`,
        [garden.id, actor.id],
      );
      const history = async () =>
        (
          await pool.query(
            `SELECT id, list_id, title, created_by, assignee_user_id, created_at, completed_at, completed_by
         FROM todo_items ORDER BY id`,
          )
        ).rows;
      const before = await history();
      // Force the final DELETE to fail after items have already moved.
      await pool.query(
        "CREATE TABLE list_reference (list_id uuid REFERENCES todo_lists(id))",
      );
      await pool.query("INSERT INTO list_reference VALUES ($1)", [garden.id]);
      await assert.rejects(todos.deleteList(member.id, garden.id), {
        code: "23503",
      });
      assert.deepEqual(await history(), before);
      await pool.query("DELETE FROM list_reference");
      assert.deepEqual(await todos.deleteList(member.id, garden.id), [
        null,
        null,
      ]);
      assert.deepEqual(
        await history(),
        before.map((row) =>
          row.list_id === garden.id ? { ...row, list_id: listId } : row,
        ),
      );
      const [item, itemError] = await todos.create(actor.id, {
        title: "Assigned",
        assigneeUserId: member.id,
      });
      assert.equal(itemError, null);
      assert(item);
      assert.equal(item.listId, listId);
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
    }),
);
