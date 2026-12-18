import { randomUUID } from "node:crypto";
import { expect, test as base } from "@playwright/test";

const test = base.extend<{ createdGroceryListIds: string[] }>({
  createdGroceryListIds: async ({ page }, use) => {
    const ids: string[] = [];
    await use(ids);
    for (const id of ids) {
      const cleanup = await page.request.delete(`/api/grocery-lists/${id}`);
      expect([204, 404]).toContain(cleanup.status());
    }
  },
});

test.use({ viewport: { width: 390, height: 740 } });

test("home checklist snapshots stay behind the tab bar while items move", async ({
  page,
  createdGroceryListIds,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);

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
  await expect(target).toBeChecked();
});
