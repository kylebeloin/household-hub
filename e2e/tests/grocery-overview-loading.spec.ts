import { randomUUID } from "node:crypto";
import { expect, test, type Locator } from "@playwright/test";

function holdResponse() {
  let release: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release: () => release() };
}

async function bounds(locator: Locator) {
  return locator.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
}

for (const { viewport, hasTouch } of [
  { viewport: { width: 390, height: 740 }, hasTouch: true },
  { viewport: { width: 1280, height: 800 }, hasTouch: false },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport, hasTouch, locale: "en-US" });
    test("past-trip search stays usable while grocery lists load", async ({
      page,
    }) => {
      await page.goto("/login");
      await page.getByLabel("Email").fill("riley@household.test");
      await page.getByLabel("Password").fill("household-hub-seed");
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page).not.toHaveURL(/\/login/);

      const request = holdResponse();
      const stamp = "2026-12-08T17:00:00Z";
      const createdBy = "00000000-0000-4000-8000-000000000002";
      const openLists = ["Open groceries", "Another list"].map((name) => ({
        id: randomUUID(),
        name,
        tag: "weekly",
        createdBy,
        completedAt: null,
        completedBy: null,
        createdAt: stamp,
        updatedAt: stamp,
        itemCount: 2,
        checkedCount: 1,
      }));
      const completedLists = [
        {
          id: randomUUID(),
          name: "Past trip",
          tag: "weekly",
          createdBy,
          completedAt: stamp,
          completedBy: createdBy,
          createdAt: stamp,
          updatedAt: stamp,
          itemCount: 2,
          checkedCount: 2,
        },
      ];

      await page.route("**/api/grocery-lists**", async (route) => {
        await request.promise;
        const url = new URL(route.request().url());
        const json = url.pathname.endsWith("/tags")
          ? []
          : url.searchParams.get("status") === "open"
            ? openLists
            : completedLists;
        await route.fulfill({ json });
      });

      try {
        await page.goto("/groceries");
        const loading = page
          .getByRole("status")
          .filter({ hasText: "Loading grocery lists" });
        const input = page.getByRole("searchbox", {
          name: "Search past trips by name or tag",
        });
        await expect(loading).toBeVisible();
        await expect(input).toBeVisible();
        const placeholderRow = loading
          .getByRole("heading", { name: "Past trips" })
          .locator("xpath=..")
          .locator("ul > li")
          .first();
        const placeholderBounds = await bounds(placeholderRow);

        await input.fill("farm");
        await expect(input).toHaveValue("farm");
        request.release();

        await expect(
          page.getByRole("link", { name: "Past trip", exact: true }),
        ).toBeVisible();
        await expect(input).toHaveValue("farm");
        const loadedRow = page
          .getByRole("link", { name: "Past trip", exact: true })
          .locator("xpath=ancestor::li");
        expect(await bounds(loadedRow)).toEqual(placeholderBounds);

        await page.getByRole("button", { name: "Search" }).click();
        await expect(page).toHaveURL(/\/groceries\?q=farm$/);
      } finally {
        request.release();
      }
    });
  });
}
