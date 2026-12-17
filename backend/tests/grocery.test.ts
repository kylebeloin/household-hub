import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app";
import { Tokens } from "../src/container";
import { migrate } from "../src/db/migrate";
import type {
  IGroceryItem,
  IGroceryList,
  IGroceryListDetail,
} from "../src/models/grocery";
import { PostgresHouseholdRepository } from "../src/repositories/household";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import { MockAuthService } from "../src/services/auth/AuthService.mock";
import {
  groceryItemInputSchema,
  groceryItemUpdateSchema,
  groceryListInputSchema,
  groceryListQuerySchema,
  groceryListUpdateSchema,
  GroceryService,
} from "../src/services/grocery";
import { HouseholdService } from "../src/services/household";
import { PostgresGroceryRepository } from "../src/repositories/grocery";
import { createTestContainer } from "./testContainer";
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

test("grocery schemas trim names, normalise tags and require nonempty updates", () => {
  assert.deepEqual(
    groceryListInputSchema.parse({ name: " Weekly ", tag: "  Costco " }),
    { name: "Weekly", tag: "costco" },
  );
  assert.deepEqual(groceryListInputSchema.parse({ name: "X", tag: " " }), {
    name: "X",
    tag: null,
  });
  for (const body of [
    { name: " " },
    { name: "x".repeat(101) },
    { name: "X", tag: "x".repeat(41) },
    { name: "X", copyFromId: "bad" },
    { name: "X", completed: true },
  ]) {
    assert(!groceryListInputSchema.safeParse(body).success);
  }
  assert(!groceryListUpdateSchema.safeParse({}).success);
  assert(
    !groceryListUpdateSchema.safeParse({ copyFromId: randomUUID() }).success,
  );
  assert.deepEqual(
    groceryItemInputSchema.parse({
      name: " Milk ",
      quantity: " 2 L ",
      category: "",
    }),
    { name: "Milk", quantity: "2 L", category: null },
  );
  assert(
    !groceryItemInputSchema.safeParse({ name: "X", checked: true }).success,
  );
  assert(!groceryItemUpdateSchema.safeParse({}).success);
  assert.deepEqual(groceryListQuerySchema.parse({}), { status: "open" });
  assert.deepEqual(
    groceryListQuerySchema.parse({
      status: "completed",
      q: " ",
      tag: " Costco",
    }),
    { status: "completed", q: undefined, tag: "costco" },
  );
  assert(!groceryListQuerySchema.safeParse({ status: "all" }).success);
  assert(!groceryListQuerySchema.safeParse({ q: ["a", "b"] }).success);
});

test(
  "PostgreSQL grocery lists copy, complete, search and stay within the household",
  { skip: !connectionString },
  () =>
    withTestSchema("grocery", async (pool) => {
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
      const [other] = await households.create(outsider.id, {
        name: "Other",
        timezone: "UTC",
      });
      assert(household && other);
      const groceries = new GroceryService(new PostgresGroceryRepository());
      const [privateList] = await groceries.createList(outsider.id, {
        name: "Private",
      });
      assert(privateList);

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
      await withServer(app, async (root) => {
        const base = `${root}/api/grocery-lists`;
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
        const json = async <T>(response: Response, status = 200) => {
          assert.equal(response.status, status);
          return (await response.json()) as T;
        };

        assert.equal((await fetch(base)).status, 401);
        assert.deepEqual(await json(await request()), []);
        assert.deepEqual(await json(await request("/tags")), []);

        const first = await json<IGroceryListDetail>(
          await request("", "POST", { name: " Weekly ", tag: "Costco" }),
          201,
        );
        assert.equal(first.name, "Weekly");
        assert.equal(first.tag, "costco");
        assert.deepEqual(first.items, []);
        assert.equal(first.completedAt, null);

        const items: IGroceryItem[] = [];
        for (const name of ["Milk", "Eggs", "Bread"]) {
          items.push(
            await json<IGroceryItem>(
              await request(`/${first.id}/items`, "POST", {
                name,
                quantity: name === "Milk" ? "2" : undefined,
              }),
              201,
            ),
          );
        }
        const checked = await json<IGroceryItem>(
          await request(`/${first.id}/items/${items[0].id}`, "PATCH", {
            checked: true,
          }),
        );
        assert(checked.checkedAt);
        assert.equal(checked.checkedBy, actor.id);
        const breadPath = `/${first.id}/items/${items[2].id}`;
        const edited = await json<IGroceryItem>(
          await request(breadPath, "PATCH", {
            name: " Sourdough ",
            quantity: "1 loaf",
            category: "Bakery",
          }),
        );
        assert.deepEqual(
          [edited.name, edited.quantity, edited.category, edited.checkedAt],
          ["Sourdough", "1 loaf", "Bakery", null],
        );
        const cleared = await json<IGroceryItem>(
          await request(breadPath, "PATCH", {
            name: "Bread",
            quantity: "",
            category: null,
          }),
        );
        assert.deepEqual(
          [cleared.name, cleared.quantity, cleared.category],
          ["Bread", null, null],
        );
        assert.equal(
          (await request(breadPath, "PATCH", { name: " " })).status,
          400,
        );
        assert.equal(
          (await request(`/${first.id}/items/${items[1].id}`, "DELETE")).status,
          204,
        );
        assert.equal(
          (await request(`/${first.id}/items/${items[1].id}`, "DELETE")).status,
          404,
        );

        const [summary] = await json<IGroceryList[]>(await request());
        assert.equal(summary.itemCount, 2);
        assert.equal(summary.checkedCount, 1);

        const completed = await json<IGroceryListDetail>(
          await request(`/${first.id}`, "PATCH", { completed: true }),
        );
        assert(completed.completedAt);
        assert.equal(completed.completedBy, actor.id);
        for (const [path, method, body] of [
          [`/${first.id}/items`, "POST", { name: "Late" }],
          [`/${first.id}/items/${items[2].id}`, "PATCH", { checked: true }],
          [`/${first.id}/items/${items[2].id}`, "DELETE", undefined],
        ] as const) {
          const response = await request(path, method, body);
          assert.equal(response.status, 409);
          assert.equal(
            ((await response.json()) as { code: string }).code,
            "GROCERY_LIST_COMPLETED",
          );
        }
        const renamed = await json<IGroceryListDetail>(
          await request(`/${first.id}`, "PATCH", { name: "Weekly shop" }),
        );
        assert.equal(renamed.completedAt, completed.completedAt);

        assert.deepEqual(await json(await request()), []);
        const copy = await json<IGroceryListDetail>(
          await request("", "POST", {
            name: "Weekly shop",
            tag: "costco",
            copyFromId: first.id,
          }),
          201,
        );
        assert.deepEqual(
          copy.items.map((item) => [item.name, item.quantity, item.checkedAt]),
          [
            ["Milk", "2", null],
            ["Bread", null, null],
          ],
        );
        assert.equal(
          (
            await request("", "POST", {
              name: "X",
              copyFromId: privateList.id,
            })
          ).status,
          422,
        );

        await json(
          await request("", "POST", { name: "Party", tag: "party" }),
          201,
        );
        assert.deepEqual(await json(await request("/tags")), [
          "party",
          "costco",
        ]);
        const search = async (query: string) =>
          (await json<IGroceryList[]>(await request(`?${query}`))).map(
            (list) => list.id,
          );
        assert.deepEqual(await search("status=completed"), [first.id]);
        assert.deepEqual(await search("status=completed&tag=COSTCO"), [
          first.id,
        ]);
        assert.deepEqual(await search("status=completed&tag=party"), []);
        assert.deepEqual(await search("q=SHOP"), [copy.id]);
        assert.deepEqual(await search("q=cost"), [copy.id]);
        assert.deepEqual(await search("q=%25"), []);
        assert.equal((await request("?status=all")).status, 400);

        for (const id of [privateList.id, randomUUID()]) {
          assert.equal((await request(`/${id}`)).status, 404);
          assert.equal(
            (await request(`/${id}`, "PATCH", { name: "X" })).status,
            404,
          );
          assert.equal(
            (await request(`/${id}/items`, "POST", { name: "X" })).status,
            404,
          );
          assert.equal((await request(`/${id}`, "DELETE")).status, 404);
        }
        assert.equal(
          (
            await request(`/${copy.id}/items/${items[0].id}`, "PATCH", {
              checked: true,
            })
          ).status,
          404,
        );
        assert.equal((await request("/bad")).status, 400);
        assert.equal(
          (await request(`/${copy.id}/items/bad`, "DELETE")).status,
          400,
        );
        assert.equal(
          (await request("", "GET", undefined, randomUUID())).status,
          409,
        );

        const reopened = await json<IGroceryListDetail>(
          await request(`/${first.id}`, "PATCH", {
            completed: false,
            tag: null,
          }),
        );
        assert.equal(reopened.completedAt, null);
        assert.equal(reopened.completedBy, null);
        assert.equal(reopened.tag, null);
        assert.equal((await request(`/${first.id}`, "DELETE")).status, 204);
        assert.equal(
          (
            await pool.query(
              "SELECT id FROM grocery_items WHERE list_id = $1",
              [first.id],
            )
          ).rowCount,
          0,
        );
      });

      for (const sql of [
        "UPDATE grocery_lists SET name = ' padded ' WHERE id = $1",
        "UPDATE grocery_lists SET tag = 'Upper' WHERE id = $1",
        "UPDATE grocery_lists SET completed_at = now() WHERE id = $1",
      ]) {
        await assert.rejects(pool.query(sql, [privateList.id]));
      }
      await pool.query("DELETE FROM households WHERE id = $1", [other.id]);
      assert.equal(
        (
          await pool.query("SELECT id FROM grocery_lists WHERE id = $1", [
            privateList.id,
          ])
        ).rowCount,
        0,
      );
    }),
);
