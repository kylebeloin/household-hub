import { randomUUID } from "node:crypto";
import { expect, test as base } from "@playwright/test";

const test = base.extend<{
  createdListIds: string[];
  createdTodoIds: string[];
}>({
  createdListIds: async ({ page }, use) => {
    const ids: string[] = [];
    await use(ids);
    for (const id of ids) {
      const cleanup = await page.request.delete(`/api/todos/lists/${id}`);
      expect([204, 404]).toContain(cleanup.status());
    }
  },
  createdTodoIds: async ({ page, createdListIds }, use) => {
    void createdListIds;
    const ids: string[] = [];
    await use(ids);
    for (const id of ids) {
      const cleanup = await page.request.delete(`/api/todos/${id}`);
      expect([204, 404]).toContain(cleanup.status());
    }
  },
});

test("household members manage lists and confirm deletion", async ({
  page,
  createdListIds,
}) => {
  const suffix = randomUUID();
  const originalName = `List ${suffix}`;
  const renamed = `Renamed ${suffix}`;

  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/todos");
  await page.getByRole("button", { name: "Manage lists" }).click();

  const manager = page.getByRole("dialog", { name: "Manage to-do lists" });
  await expect(manager.getByText("General (default)")).toBeVisible();
  await expect(
    manager.getByRole("button", { name: "Rename General" }),
  ).toHaveCount(0);
  await expect(
    manager.getByRole("button", { name: "Delete General" }),
  ).toHaveCount(0);

  await manager.getByRole("button", { name: "Add list" }).click();
  await page.getByLabel("List name").fill(`  ${originalName}  `);
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/todos/lists") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save list" }).click();
  const createResponse = await created;
  expect(createResponse.status()).toBe(201);
  const listId = ((await createResponse.json()) as { id: string }).id;
  createdListIds.push(listId);
  await expect(manager.getByText(originalName)).toBeVisible();

  await manager.getByRole("button", { name: `Rename ${originalName}` }).click();
  await page.getByLabel("List name").fill(renamed);
  await page.getByRole("button", { name: "Save list" }).click();
  await expect(manager.getByText(renamed)).toBeVisible();

  await manager.getByRole("button", { name: `Delete ${renamed}` }).click();
  const confirm = page.getByRole("dialog", { name: `Delete “${renamed}”?` });
  await expect(
    confirm.getByText(/moved to General, including completed/),
  ).toBeVisible();
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(manager.getByText(renamed)).toBeVisible();

  const path = `**/api/todos/lists/${listId}`;
  await page.route(path, (route) => route.fulfill({ status: 500 }));
  await manager.getByRole("button", { name: `Delete ${renamed}` }).click();
  await confirm.getByRole("button", { name: "Delete list" }).click();
  await expect(
    confirm.getByText("We couldn't delete this list. Please try again."),
  ).toBeVisible();
  await page.unroute(path);

  const listsRefreshed = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/todos/lists") &&
      response.request().method() === "GET",
  );
  const itemsRefreshed = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/todos") &&
      response.request().method() === "GET",
  );
  await confirm.getByRole("button", { name: "Delete list" }).click();
  expect((await listsRefreshed).status()).toBe(200);
  expect((await itemsRefreshed).status()).toBe(200);
  await expect(manager.getByText(renamed)).toHaveCount(0);
  createdListIds.pop();
});

test("chooses a list without losing a draft and moves a completed to-do", async ({
  page,
  createdListIds,
  createdTodoIds,
}) => {
  const suffix = randomUUID();
  const title = `Task ${suffix}`;
  const listName = `List ${suffix}`;
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/todos");
  await page.getByRole("button", { name: "Add a to-do" }).click();
  const add = page.getByRole("dialog", { name: "Add a to-do" });
  const list = add.getByLabel("List", { exact: true });
  const generalId = await list.inputValue();
  await expect(list.locator("option:checked")).toHaveText("General");
  await add.getByLabel("Title").fill(title);
  const assignee = await add.getByLabel("Assignee").inputValue();
  await add.getByRole("button", { name: "Create a list" }).click();
  await add.getByLabel("New list name").fill(listName);
  const path = "**/api/todos/lists";
  await page.route(path, (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500 })
      : route.continue(),
  );
  await add.getByRole("button", { name: "Create list", exact: true }).click();
  await expect(add.getByText(/Unable to create this list/)).toBeVisible();
  await expect(add.getByLabel("Title")).toHaveValue(title);
  await expect(add.getByLabel("Assignee")).toHaveValue(assignee);
  await page.unroute(path);
  const createdList = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/todos/lists") &&
      response.request().method() === "POST",
  );
  await add.getByRole("button", { name: "Create list", exact: true }).click();
  const listResponse = await createdList;
  expect(listResponse.status()).toBe(201);
  const listId = ((await listResponse.json()) as { id: string }).id;
  createdListIds.push(listId);
  await expect(list).toHaveValue(listId);
  await expect(add.getByLabel("Title")).toHaveValue(title);
  await expect(add.getByLabel("Assignee")).toHaveValue(assignee);
  const createdTodo = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/todos") &&
      response.request().method() === "POST",
  );
  await add.getByRole("button", { name: "Add to-do" }).click();
  const todoResponse = await createdTodo;
  expect(todoResponse.status()).toBe(201);
  const todo = (await todoResponse.json()) as {
    id: string;
    listId: string;
    assigneeUserId: string | null;
  };
  createdTodoIds.push(todo.id);
  expect(todo.listId).toBe(listId);
  expect(todo.assigneeUserId).toBe(assignee);

  const completedResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/todos/${todo.id}`) &&
      response.request().method() === "PATCH",
  );
  await page.getByText(title, { exact: true }).click();
  const completed = (await (await completedResponse).json()) as {
    completedAt: string;
    completedBy: string;
  };
  await page.getByLabel("Status").selectOption("done");
  await page.getByRole("button", { name: `Edit ${title}` }).click();
  const edit = page.getByRole("dialog", { name: "Edit to-do" });
  await expect(edit.getByLabel("List", { exact: true })).toHaveValue(listId);
  const changedTitle = `Updated ${suffix}`;
  const changed = await page.request.patch(`/api/todos/${todo.id}`, {
    data: { title: changedTitle },
  });
  expect(changed.status()).toBe(200);
  const refreshed = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/todos") &&
      response.request().method() === "GET",
  );
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  expect((await refreshed).status()).toBe(200);
  await expect(page.getByText(changedTitle, { exact: true })).toBeVisible();
  await expect(edit.getByLabel("Edit title")).toHaveValue(title);
  await edit.getByLabel("List", { exact: true }).selectOption(generalId);
  const movedResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/todos/${todo.id}`) &&
      response.request().method() === "PATCH",
  );
  await edit.getByRole("button", { name: "Save changes" }).click();
  const moved = await movedResponse;
  expect(moved.status()).toBe(200);
  expect(moved.request().postDataJSON()).toEqual({ listId: generalId });
  expect(await moved.json()).toMatchObject({
    id: todo.id,
    title: changedTitle,
    listId: generalId,
    assigneeUserId: assignee,
    completedAt: completed.completedAt,
    completedBy: completed.completedBy,
  });
});
