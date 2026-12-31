import { randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import { recordCardHeights } from "./helpers/recordCardHeights.js";
import { seekTabSlide } from "./helpers/seekTabSlide.js";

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

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("mobile to-do filters stay compact and manage lists from the filter sheet", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/todos");
  await page.setViewportSize({ width: 320, height: 844 });

  const tabs = page.getByRole("tablist", { name: "To-do assignee" });
  const filterButton = page.getByRole("button", {
    name: "Filters",
    exact: true,
  });
  await expect(tabs).toBeVisible();
  await expect(filterButton).toBeVisible();
  await expect(page.getByLabel("Status")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Manage lists" })).toHaveCount(
    0,
  );
  const tabsBox = await tabs.boundingBox();
  const filtersBox = await filterButton.boundingBox();
  expect(tabsBox).not.toBeNull();
  expect(filtersBox).not.toBeNull();
  expect(Math.abs((tabsBox?.y ?? 0) - (filtersBox?.y ?? 0))).toBeLessThan(4);
  expect((filtersBox?.x ?? 0) + (filtersBox?.width ?? 0)).toBeLessThanOrEqual(
    320,
  );

  await filterButton.click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters.getByLabel("Status").selectOption("done");
  await expect(
    page.getByRole("button", { name: "Filters, 1 active", exact: true }),
  ).toBeVisible();
  await filters.getByLabel("Filter by list").selectOption({ label: "Travel" });
  await expect(
    page.getByRole("button", { name: "Filters, 2 active", exact: true }),
  ).toBeVisible();
  await filters.getByRole("button", { name: "Clear filters" }).click();
  await expect(filters.getByLabel("Status")).toHaveValue("open");
  await expect(filters.getByLabel("Filter by list")).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Filters", exact: true }),
  ).toBeVisible();

  await filters.getByRole("button", { name: "Manage lists" }).click();
  const manager = page.getByRole("dialog", { name: "Manage to-do lists" });
  await expect(manager).toBeVisible();
  await manager.getByRole("button", { name: "Close" }).click();
  await expect(filters).toBeVisible();
  await filters.getByRole("button", { name: "Done" }).click();
  await expect(filters).toHaveCount(0);
});

test("to-do assignee panels slide the way the tab moved", async ({ page }) => {
  await page.setViewportSize({ width: 328, height: 780 });
  await signIn(page);
  await page.goto("/todos");

  const tabs = page.getByRole("tablist", { name: "To-do assignee" });
  const panel = page.getByRole("tabpanel");
  await expect(panel).toBeVisible();
  await page.waitForFunction(
    () => !document.documentElement.matches(":active-view-transition"),
  );
  const button = page.getByRole("button", { name: "Add a to-do" });
  const bounds = await button.boundingBox();
  if (!bounds) throw new Error("The floating add button is missing");
  const buttonCenter = {
    x: Math.round(bounds.x + bounds.width / 2 - 8),
    y: Math.round(bounds.y + bounds.height / 2 - 8),
    width: 16,
    height: 16,
  };
  const buttonBefore = await page.screenshot({ clip: buttonCenter });
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  const dock = await navigation.getByRole("list").boundingBox();
  if (!dock) throw new Error("The navigation dock is missing");
  // The curved ends can rasterize differently in a transition snapshot.
  const dockCenter = {
    x: dock.x + dock.height / 2,
    y: dock.y,
    width: dock.width - dock.height,
    height: dock.height,
  };
  const navigationBefore = await page.screenshot({ clip: dockCenter });

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  async function panelSlides(tab: string) {
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
    await tabs.getByRole("tab", { name: tab }).click();
    const names = await page.waitForFunction(() => {
      const slides = document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation)
        .map((animation) => ({
          name: animation.animationName,
          pseudoElement: (animation.effect as KeyframeEffect | null)
            ?.pseudoElement,
        }))
        .filter(
          ({ name, pseudoElement }) =>
            name.startsWith("slide-") &&
            pseudoElement?.startsWith("::view-transition-group("),
        )
        .map(({ name }) => name)
        .sort();
      return slides.length === 2 ? slides : false;
    });
    await seekTabSlide(page);
    const buttonDuring = await page.screenshot({ clip: buttonCenter });
    expect(
      (await page.screenshot({ clip: dockCenter })).equals(navigationBefore),
      "Sliding rows must not paint over the navigation bar",
    ).toBe(true);
    expect
      .soft(
        buttonDuring.equals(buttonBefore),
        `The floating add button stays in front during the slide to ${tab}`,
      )
      .toBe(true);
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await page.waitForFunction(
      () => !document.documentElement.matches(":active-view-transition"),
    );
    return names.jsonValue();
  }

  expect(await panelSlides("Everyone")).toEqual([
    "slide-from-end",
    "slide-to-start",
  ]);
  expect(await panelSlides("Mine")).toEqual([
    "slide-from-start",
    "slide-to-end",
  ]);
  await expect(panel).toHaveCount(1);
});

test("main navigation receives pointer input during a to-do tab slide", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/todos");
  await expect(page.getByRole("tabpanel")).toBeVisible();
  await page.waitForFunction(
    () => !document.documentElement.matches(":active-view-transition"),
  );

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  try {
    await page.getByRole("tab", { name: "Everyone" }).click();
    await page.waitForFunction(() =>
      document.documentElement.matches(
        ":active-view-transition-type(tabs-next)",
      ),
    );
    await page.getByRole("link", { name: "Calendar", exact: true }).click({
      timeout: 2000,
    });
  } finally {
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  }
  await expect(page).toHaveURL(/\/calendar$/);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`to-do card resizes on loading and tab changes (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await signIn(page);
    const listId = randomUUID();
    const householdId = randomUUID();
    const createdBy = randomUUID();
    const createdAt = "2026-12-08T17:00:00Z";
    const todos = Array.from({ length: 8 }, (_, index) => ({
      id: randomUUID(),
      listId,
      title: `Unassigned to-do ${index + 1}`,
      assigneeUserId: null,
      createdBy,
      createdAt,
      updatedAt: createdAt,
      completedAt: null,
      completedBy: null,
      dueAt: null,
    }));
    await page.route("**/api/todos/lists", (route) =>
      route.fulfill({
        json: [
          {
            id: listId,
            householdId,
            name: "General",
            isDefault: true,
            createdAt,
            updatedAt: createdAt,
          },
        ],
      }),
    );
    let release: () => void;
    const load = new Promise<void>((resolve) => {
      release = resolve;
    });
    const releaseLoad = () => release();
    await page.route("**/api/todos", async (route) => {
      await load;
      await route.fulfill({ json: todos });
    });

    const card = page.getByRole("region", { name: "To-dos", exact: true });
    async function expectResize(
      action: () => Promise<void>,
      direction: "shrink" | "grow",
      description: string,
    ) {
      const stop = await recordCardHeights(card);
      await action();
      const heights = await stop();
      const from = heights[0];
      const to = heights[heights.length - 1];
      expect(direction === "grow" ? to - from : from - to).toBeGreaterThan(40);
      const intermediate = [...new Set(heights)].filter(
        (height) =>
          height > Math.min(from, to) + 2 && height < Math.max(from, to) - 2,
      );
      if (reducedMotion === "reduce") {
        expect(intermediate, description).toHaveLength(0);
      } else {
        expect.soft(intermediate.length, description).toBeGreaterThan(1);
      }
    }

    try {
      await page.goto("/todos");
      await expect(card.getByRole("status")).toHaveText("Loading to-dos");
      const empty = card.getByText("You have no open to-dos.");
      await expectResize(
        async () => {
          releaseLoad();
          await expect(empty).toBeVisible();
        },
        "shrink",
        "skeleton to loaded",
      );
      await expectResize(
        async () => {
          await card.getByRole("tab", { name: "Everyone" }).click();
          await expect(card.getByRole("checkbox")).toHaveCount(todos.length);
        },
        "grow",
        "Mine to Everyone",
      );
      await expectResize(
        async () => {
          await card.getByRole("tab", { name: "Mine" }).click();
          await expect(empty).toBeVisible();
        },
        "shrink",
        "Everyone to Mine",
      );
    } finally {
      releaseLoad();
    }
  });
}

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
  await add.getByLabel("New list name").press("Enter");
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
  await page.getByRole("checkbox", { name: title, exact: true }).click();
  const completed = (await (await completedResponse).json()) as {
    completedAt: string;
    completedBy: string;
  };
  await page.getByLabel("Status").selectOption("done");
  await page.getByRole("button", { name: title, exact: true }).click();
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

test("refreshes list data with to-dos and guards a deleted list selection", async ({
  page,
  createdListIds,
}) => {
  await signIn(page);
  await page.goto("/todos");
  const filter = page.getByRole("combobox", { name: "Filter by list" });
  await expect(filter).toBeVisible();

  const listName = `List ${randomUUID()}`;
  const response = await page.request.post("/api/todos/lists", {
    data: { name: listName },
  });
  expect(response.status()).toBe(201);
  const { id } = (await response.json()) as { id: string };
  createdListIds.push(id);

  const refreshedLists = page.waitForResponse(
    (result) =>
      result.url().endsWith("/api/todos/lists") &&
      result.request().method() === "GET",
  );
  const refreshedTodos = page.waitForResponse(
    (result) =>
      result.url().endsWith("/api/todos") &&
      result.request().method() === "GET",
  );
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  expect((await refreshedLists).status()).toBe(200);
  expect((await refreshedTodos).status()).toBe(200);
  await expect(
    filter.locator("option").filter({ hasText: listName }),
  ).toHaveCount(1);

  await page.getByRole("button", { name: "Add a to-do" }).click();
  const add = page.getByRole("dialog", { name: "Add a to-do" });
  const selectedList = add.getByLabel("List", { exact: true });
  await selectedList.selectOption(id);
  await add.getByLabel("Title").fill(`Task ${randomUUID()}`);

  const deleted = await page.request.delete(`/api/todos/lists/${id}`);
  expect(deleted.status()).toBe(204);
  const listsAfterDelete = page.waitForResponse(
    (result) =>
      result.url().endsWith("/api/todos/lists") &&
      result.request().method() === "GET",
  );
  const todosAfterDelete = page.waitForResponse(
    (result) =>
      result.url().endsWith("/api/todos") &&
      result.request().method() === "GET",
  );
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await Promise.all([listsAfterDelete, todosAfterDelete]);
  await expect(selectedList.locator("option:checked")).toHaveText(
    "List no longer available",
  );

  let todoCreates = 0;
  await page.route("**/api/todos", async (route) => {
    if (route.request().method() === "POST") todoCreates += 1;
    await route.continue();
  });
  await add.getByRole("button", { name: "Add to-do" }).click();
  await expect(add.getByText("Select an available list.")).toBeVisible();
  expect(todoCreates).toBe(0);
});

test("browses a list and falls back to all lists when it is deleted", async ({
  page,
  createdListIds,
  createdTodoIds,
}) => {
  await signIn(page);
  const suffix = randomUUID();
  const listName = `List ${suffix}`;
  const title = `Task ${suffix}`;
  const listResponse = await page.request.post("/api/todos/lists", {
    data: { name: listName },
  });
  expect(listResponse.status()).toBe(201);
  const { id: listId } = (await listResponse.json()) as { id: string };
  createdListIds.push(listId);
  const todoResponse = await page.request.post("/api/todos", {
    data: { title, listId },
  });
  expect(todoResponse.status()).toBe(201);
  const { id: todoId } = (await todoResponse.json()) as { id: string };
  createdTodoIds.push(todoId);

  await page.goto("/todos");
  await page.getByRole("tab", { name: "Everyone" }).click();
  const filter = page.getByRole("combobox", { name: "Filter by list" });
  const group = page.getByRole("region", { name: listName, exact: true });
  await expect(
    group.getByRole("checkbox", { name: title, exact: true }),
  ).toBeVisible();
  await filter.selectOption({ label: "General" });
  await expect(group).toHaveCount(0);
  await filter.selectOption(listId);
  await expect(
    group.getByRole("checkbox", { name: title, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add a to-do" }).click();
  const add = page.getByRole("dialog", { name: "Add a to-do" });
  await expect(add.getByLabel("List", { exact: true })).toHaveValue(listId);
  await add.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Manage lists" }).click();
  const manager = page.getByRole("dialog", { name: "Manage to-do lists" });
  await manager.getByRole("button", { name: `Delete ${listName}` }).click();
  await page
    .getByRole("dialog", { name: `Delete “${listName}”?` })
    .getByRole("button", { name: "Delete list" })
    .click();
  await expect(manager.getByText(listName, { exact: true })).toHaveCount(0);
  await manager.getByRole("button", { name: "Close" }).first().click();

  await expect(filter).toHaveValue("");
  await expect(
    page
      .getByRole("region", { name: "General", exact: true })
      .getByRole("checkbox", { name: title, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: `More actions for ${title}` }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const selection = page
    .getByRole("dialog", { name: "Edit to-do" })
    .getByLabel("List", { exact: true });
  await expect(selection.locator("option:checked")).toHaveText("General");
});

for (const resource of [
  { path: "**/api/todos", failure: "Unable to load to-dos." },
  { path: "**/api/todos/lists", failure: "Unable to load to-do lists." },
]) {
  test(`recovers after the initial ${resource.path} load fails`, async ({
    page,
  }) => {
    await signIn(page);
    await page.route(resource.path, (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ status: 500 })
        : route.continue(),
    );
    await page.goto("/todos");
    await expect(
      page.getByText(resource.failure, { exact: true }),
    ).toBeVisible();
    await page.unroute(resource.path);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(
      page.getByRole("button", { name: "Add a to-do" }),
    ).toBeVisible();
    await expect(page.getByText(resource.failure, { exact: true })).toHaveCount(
      0,
    );
  });
}

test("a household change replaces both to-do and list data", async ({
  page,
  createdListIds,
  createdTodoIds,
}) => {
  await signIn(page);
  const suffix = randomUUID();
  const originalTitle = `Original task ${suffix}`;
  const nextTitle = `New task ${suffix}`;
  const originalList = `Original list ${suffix}`;
  const nextList = `New list ${suffix}`;
  const meResponse = await page.request.get("/api/auth/me");
  expect(meResponse.status()).toBe(200);
  const me = (await meResponse.json()) as { id: string };
  const householdResponse = await page.request.get("/api/household");
  expect(householdResponse.status()).toBe(200);
  const household = (await householdResponse.json()) as Record<string, unknown>;
  const listResponse = await page.request.post("/api/todos/lists", {
    data: { name: originalList },
  });
  expect(listResponse.status()).toBe(201);
  const list = (await listResponse.json()) as Record<string, unknown> & {
    id: string;
  };
  createdListIds.push(list.id);
  const todoResponse = await page.request.post("/api/todos", {
    data: { title: originalTitle, listId: list.id, assigneeUserId: me.id },
  });
  expect(todoResponse.status()).toBe(201);
  const todo = (await todoResponse.json()) as Record<string, unknown> & {
    id: string;
  };
  createdTodoIds.push(todo.id);

  const nextHouseholdId = randomUUID();
  const nextDefaultId = randomUUID();
  const nextTodoId = randomUUID();
  const nextListId = randomUUID();
  let switched = false;
  await page.route("**/api/household", (route) =>
    switched
      ? route.fulfill({ json: { ...household, id: nextHouseholdId } })
      : route.continue(),
  );
  await page.route("**/api/household/members", (route) =>
    switched ? route.fulfill({ json: [] }) : route.continue(),
  );
  await page.route("**/api/todos", (route) =>
    route.request().headers()["x-household-id"] === nextHouseholdId
      ? route.fulfill({
          json: [
            {
              ...todo,
              id: nextTodoId,
              title: nextTitle,
              listId: nextDefaultId,
            },
          ],
        })
      : route.continue(),
  );
  await page.route("**/api/todos/lists", (route) =>
    route.request().headers()["x-household-id"] === nextHouseholdId
      ? route.fulfill({
          json: [
            {
              ...list,
              id: nextDefaultId,
              householdId: nextHouseholdId,
              name: "General",
              isDefault: true,
            },
            {
              ...list,
              id: nextListId,
              householdId: nextHouseholdId,
              name: nextList,
            },
          ],
        })
      : route.continue(),
  );
  await page.route(`**/api/todos/${todo.id}`, (route) => {
    switched = true;
    return route.fulfill({
      status: 409,
      json: { code: "HOUSEHOLD_CONTEXT_CHANGED" },
    });
  });

  await page.goto("/todos");
  await expect(page.getByText(originalTitle, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Manage lists" }).click();
  const manager = page.getByRole("dialog", { name: "Manage to-do lists" });
  await expect(manager.getByText(originalList, { exact: true })).toBeVisible();
  await manager.getByRole("button", { name: "Close" }).first().click();
  await page
    .getByRole("checkbox", { name: originalTitle, exact: true })
    .click();
  await expect(page.getByText(nextTitle, { exact: true })).toBeVisible();
  await expect(page.getByText(originalTitle, { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Manage lists" }).click();
  await expect(manager.getByText(nextList, { exact: true })).toBeVisible();
  await expect(manager.getByText(originalList, { exact: true })).toHaveCount(0);
});

test("the home checklist completes and reopens a to-do", async ({
  page,
  createdTodoIds,
}) => {
  await signIn(page);
  const title = `Home task ${randomUUID()}`;
  const response = await page.request.post("/api/todos", { data: { title } });
  expect(response.status()).toBe(201);
  const { id } = (await response.json()) as { id: string };
  createdTodoIds.push(id);

  await page.goto("/");
  const checkbox = page.getByRole("checkbox", { name: title, exact: true });
  await expect(checkbox).not.toBeChecked();
  await page.getByText(title, { exact: true }).click();
  await expect(checkbox).toBeChecked();
  await page.getByText(title, { exact: true }).click();
  await expect(checkbox).not.toBeChecked();
});

test("a to-do row's text opens it, and deleting asks first", async ({
  page,
  createdTodoIds,
}) => {
  await signIn(page);
  const title = `Careful task ${randomUUID()}`;
  const response = await page.request.post("/api/todos", { data: { title } });
  expect(response.status()).toBe(201);
  const { id } = (await response.json()) as { id: string };
  createdTodoIds.push(id);
  await page.goto("/todos");
  await page.getByRole("tab", { name: "Everyone" }).click();

  const checkbox = page.getByRole("checkbox", { name: title, exact: true });
  await page.getByRole("button", { name: title, exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Edit to-do" });
  await expect(edit.getByLabel("Edit title")).toHaveValue(title);
  await edit.getByRole("button", { name: "Cancel" }).click();
  await expect(checkbox).not.toBeChecked();

  const actions = page.getByRole("button", {
    name: `More actions for ${title}`,
  });
  await actions.click();
  await page.getByRole("button", { name: "Assign", exact: true }).click();
  const assignee = page.getByRole("combobox", {
    name: `Assignee for ${title}`,
  });
  const member = await assignee.getByRole("option").nth(1).innerText();
  await assignee.selectOption({ label: member });
  await expect(
    page.getByRole("img", { name: `Assignee for ${title}: ${member}` }),
  ).toBeVisible();

  const remove = async () => {
    await actions.click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    return page.getByRole("dialog", { name: "Delete this to-do?" });
  };
  await (await remove()).getByRole("button", { name: "Cancel" }).click();
  await expect(checkbox).toBeVisible();

  await (await remove()).getByRole("button", { name: "Delete to-do" }).click();
  await expect(checkbox).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "To-dos" })).toBeVisible();
  await expect(checkbox).toHaveCount(0);
});
