import { expect, test } from "@playwright/test";
import {
  mockGroceryListId,
  mockHousehold,
  mockTimeZone,
} from "./helpers/mockHousehold.js";

/**
 * Screenshots of every main page in each theme and scheme, against the
 * production preview with a mocked household (no dev stack needed). Update
 * the baselines after an intended visual change with
 * `npm run test:e2e:visual -- --update-snapshots`.
 */
const previewURL = "http://localhost:4173";

const pages: [name: string, path: string][] = [
  ["home", "/"],
  ["calendar-list", "/calendar?display=list"],
  ["calendar-day", "/calendar"],
  ["calendar-3-day", "/calendar?view=week"],
  ["calendar-month", "/calendar?view=month"],
  ["todos", "/todos"],
  ["groceries-list", `/groceries/${mockGroceryListId}`],
  ["chores", "/chores"],
  ["household", "/household"],
  ["settings", "/settings"],
];

const themes = ["aurora", "aurora-prism"];
const schemes = ["light", "dark"] as const;

test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
  timezoneId: mockTimeZone,
  locale: "en-US",
  // page.route cannot see requests made from the service worker.
  serviceWorkers: "block",
});

test("grocery headings and list cards share the page edges without horizontal scrolling", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockHousehold(page);
  await page.goto(`${previewURL}/groceries/${mockGroceryListId}`);
  const main = page.getByRole("main");
  const bakery = main.getByRole("region", { name: "Bakery" });
  const dairy = main.getByRole("heading", { name: "Dairy" });
  await expect(dairy).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const title = await page.getByRole("heading", { level: 1 }).boundingBox();
    const heading = await bakery.getByRole("heading").boundingBox();
    const card = await bakery.getByRole("list").boundingBox();
    const row = await bakery.getByRole("listitem").boundingBox();
    const next = await dairy.boundingBox();
    if (!title || !heading || !card || !row || !next)
      throw new Error("Expected two visible grocery groups");
    expect(heading.x).toBe(title.x);
    expect(card.x).toBe(title.x);
    expect(card.width).toBe(title.width);
    expect(card.y - heading.y - heading.height).toBe(8);
    expect(row.x - card.x).toBe(12);
    expect(row.width).toBe(card.width - 24);
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(next.y - card.y - card.height).toBe(16);
    expect(await main.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
      0,
    );
  }
});

test("checklist and chore rows share their group surface", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockHousehold(page);
  for (const { path, name, split } of [
    { path: "/", name: "Vacuum the stairs", split: false },
    { path: "/todos", name: "Book the plumber", split: true },
    { path: `/groceries/${mockGroceryListId}`, name: "Sourdough", split: true },
  ]) {
    await page.goto(`${previewURL}${path}`);
    const checkbox = page.getByRole("checkbox", { name, exact: true });
    await expect(checkbox).toBeAttached();
    const row = checkbox.locator(split ? "../.." : "..");
    await expect(row).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    const bounds = await row.boundingBox();
    if (!bounds) throw new Error(`Missing checklist row for ${name}`);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
  }

  await page.goto(`${previewURL}/chores`);
  const due = page.getByRole("region", { name: "Due now" });
  const rows = due.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  const row = rows.first().locator(":scope > div");
  await expect(row).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(row).toHaveCSS("border-top-width", "0px");
  await expect(rows.nth(1)).toHaveCSS("border-top-width", "1px");
  await expect(
    due.getByRole("button", { name: "Done: Take out recycling" }),
  ).toBeVisible();
  await expect(
    due.getByRole("button", { name: "Skip: Take out recycling" }),
  ).toBeVisible();
});

for (const width of [320, 1280]) {
  test(`chore loading rows reserve space at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockHousehold(page);
    let release: () => void = () => {};
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/chores/due**", async (route) => {
      await pending;
      await route.fallback();
    });
    try {
      await page.goto(`${previewURL}/chores`);
      const loading = page
        .getByRole("status")
        .filter({ hasText: "Loading chores" });
      await expect(loading).toBeVisible();
      const placeholder = loading.locator("ul").first().locator("li").first();
      const before = await placeholder.boundingBox();
      release();
      const loaded = page
        .getByRole("button", { name: "Done: Take out recycling" })
        .locator("xpath=ancestor::li");
      await expect(loaded).toBeVisible();
      const after = await loaded.boundingBox();
      if (!before || !after) throw new Error("Missing chore row");
      expect(before.x).toBeCloseTo(after.x, 0);
      expect(before.width).toBeCloseTo(after.width, 0);
      expect(before.height).toBeCloseTo(after.height, 0);
    } finally {
      release();
    }
  });
}

for (const theme of themes) {
  for (const scheme of schemes) {
    test.describe(`${theme} ${scheme}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.emulateMedia({
          colorScheme: scheme,
          reducedMotion: "reduce",
        });
        await page.addInitScript(
          (saved) => localStorage.setItem("hh.theme", saved),
          JSON.stringify({ theme, scheme }),
        );
        await mockHousehold(page);
      });

      for (const [name, path] of pages) {
        test(name, async ({ page }) => {
          await page.goto(`${previewURL}${path}`);
          await expect(page.locator("main")).toBeVisible();
          await expect(page.locator("[aria-busy='true']")).toHaveCount(0);
          await expect(page).toHaveScreenshot(
            `${theme}-${scheme}-${name}.png`,
            {
              fullPage: true,
            },
          );
        });
      }
    });
  }
}
