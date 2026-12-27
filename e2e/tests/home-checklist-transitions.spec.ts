import { randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";

const test = base.extend<{
  createdGroceryListIds: string[];
  createdTodoIds: string[];
}>({
  createdGroceryListIds: async ({ page }, use) => {
    const ids: string[] = [];
    await use(ids);
    for (const id of ids) {
      const cleanup = await page.request.delete(`/api/grocery-lists/${id}`);
      expect([204, 404]).toContain(cleanup.status());
    }
  },
  createdTodoIds: async ({ page }, use) => {
    const ids: string[] = [];
    await use(ids);
    for (const id of ids) {
      const cleanup = await page.request.delete(`/api/todos/${id}`);
      expect([204, 404]).toContain(cleanup.status());
    }
  },
});

test.use({ viewport: { width: 390, height: 740 } });

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Collects the view transition classes React puts on a container's inline style. */
function recordTransitionClasses(container: HTMLElement): string[] {
  const classes: string[] = [];
  new MutationObserver(() => {
    const value = container.style.getPropertyValue("view-transition-class");
    if (value) classes.push(value);
  }).observe(container, { attributes: true, attributeFilter: ["style"] });
  return classes;
}

test("home checklist snapshots stay behind the tab bar while items move", async ({
  page,
  createdGroceryListIds,
}) => {
  await signIn(page);

  const me = (await (await page.request.get("/api/auth/me")).json()) as {
    householdId: string;
  };
  const name = `Transition ${randomUUID()}`;
  const created = await page.request.post("/api/grocery-lists", {
    headers: { "x-household-id": me.householdId },
    data: { name },
  });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as { id: string };
  createdGroceryListIds.push(id);
  for (let index = 1; index <= 20; index++) {
    const item = await page.request.post(`/api/grocery-lists/${id}/items`, {
      data: { name: `Item ${String(index).padStart(2, "0")}` },
    });
    expect(item.status()).toBe(201);
  }

  await page.goto("/");
  await page
    .getByRole("region", { name: "Today" })
    .getByRole("tab", { name: "Groceries" })
    .click();
  const list = page.getByRole("region", { name });
  const target = list.getByRole("checkbox", { name: "Item 01", exact: true });
  await target.evaluate((element) => {
    const main = element.closest("main")!;
    const offset =
      element.getBoundingClientRect().top -
      main.getBoundingClientRect().top -
      main.clientHeight * 0.6;
    main.scrollTop += offset;
  });
  await expect(target).toBeInViewport();

  const tabBar = page.getByRole("navigation", { name: "Main navigation" });
  const before = await tabBar.screenshot();
  const checklistClasses = await list
    .locator("ul")
    .evaluateHandle(recordTransitionClasses);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  await list.getByText("Item 01", { exact: true }).click();
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .some((animation) =>
        (animation.effect as KeyframeEffect | null)?.pseudoElement?.startsWith(
          "::view-transition",
        ),
      ),
  );
  const during = await tabBar.screenshot();
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });

  expect(Buffer.compare(during, before)).toBe(0);
  expect(await checklistClasses.jsonValue()).toContain("task-checklist");
  await expect(target).toBeChecked();
});

test("today panels slide the way the tab moved", async ({ page }) => {
  await signIn(page);

  await page.goto("/");
  const today = page.getByRole("region", { name: "Today" });
  const panel = today.getByRole("tabpanel");
  await expect(panel.getByRole("checkbox").first()).toBeVisible();

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  async function panelSlides(tab: string) {
    const panelClasses = await panel.evaluateHandle(recordTransitionClasses);
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
    await today.getByRole("tab", { name: tab }).click();
    const slides = await page.waitForFunction(() => {
      const groups = document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation)
        .map((animation) => ({
          animationName: animation.animationName,
          pseudoElement: (animation.effect as KeyframeEffect | null)
            ?.pseudoElement,
        }))
        .filter(({ pseudoElement }) =>
          pseudoElement?.startsWith("::view-transition-group("),
        );
      const names = groups
        .map((animation) => animation.animationName)
        .filter((name) => name.startsWith("slide-"))
        .sort();
      if (names.length !== 2) return false;
      return {
        names,
        indicatorSlides: groups.some(({ pseudoElement }) =>
          pseudoElement?.endsWith("-indicator)"),
        ),
        cardAnimates: groups.some(
          ({ pseudoElement }) =>
            pseudoElement === "::view-transition-group(today-card)",
        ),
      };
    });
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await expect(panel.getByRole("checkbox").first()).toBeVisible();
    await page.waitForFunction(
      () => !document.documentElement.matches(":active-view-transition"),
    );
    expect(await panelClasses.jsonValue()).toContain("tab-panel");
    return slides.jsonValue();
  }

  expect(await panelSlides("Groceries")).toEqual({
    names: ["slide-from-end", "slide-to-start"],
    indicatorSlides: true,
    cardAnimates: false,
  });
  expect(await panelSlides("Tasks")).toEqual({
    names: ["slide-from-start", "slide-to-end"],
    indicatorSlides: true,
    cardAnimates: false,
  });
});

test("the kiosk task panel joins the transition that moves its tasks", async ({
  page,
  createdTodoIds,
}) => {
  await signIn(page);
  const title = `Kiosk task ${randomUUID()}`;
  const response = await page.request.post("/api/todos", { data: { title } });
  expect(response.status()).toBe(201);
  const { id } = (await response.json()) as { id: string };
  createdTodoIds.push(id);

  await page.goto("/kiosk");
  const tasks = page.getByRole("region", { name: "Tasks" });
  const task = tasks.getByRole("checkbox", { name: title });
  await expect(task).not.toBeChecked();

  const panelClasses = await tasks.evaluateHandle(recordTransitionClasses);
  await tasks.getByText(title, { exact: true }).click();
  await expect(task).toBeChecked();
  await page.waitForFunction(
    () => !document.documentElement.matches(":active-view-transition"),
  );
  expect(await panelClasses.jsonValue()).toContain("task-checklist");
});
