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
  ["jobs", "/jobs"],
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

test("chore actions remain usable and report failed updates", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockHousehold(page);
  await page.goto(`${previewURL}/chores`);

  for (const [label, action] of [
    ["Done", "complete"],
    ["Skip", "skip"],
  ]) {
    const button = page.getByRole("button", {
      name: `${label}: Take out recycling`,
    });
    const request = page.waitForRequest(
      (candidate) =>
        candidate.method() === "POST" && candidate.url().endsWith(`/${action}`),
    );
    await button.click();
    await request;
    await expect(page.getByRole("alert")).toContainText(
      "We couldn't update this chore",
    );
    await expect(button).toBeEnabled();
  }
});

test("tab indicators and panels still animate in both directions", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await mockHousehold(page);
  await page.goto(`${previewURL}/todos`);
  const tabs = page.getByRole("tablist", { name: "To-do assignee" });
  await expect(tabs).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  try {
    for (const [label, direction] of [
      ["Everyone", "tabs-next"],
      ["Mine", "tabs-previous"],
    ]) {
      await page.waitForFunction(
        () => !document.documentElement.matches(":active-view-transition"),
      );
      await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
      await tabs.getByRole("tab", { name: label }).click();
      await page.waitForFunction((transition) => {
        const animations = document
          .getAnimations()
          .filter((animation) => animation instanceof CSSAnimation)
          .map((animation) => ({
            name: animation.animationName,
            pseudo: (animation.effect as KeyframeEffect | null)?.pseudoElement,
          }));
        return (
          document.documentElement.matches(
            `:active-view-transition-type(${transition})`,
          ) &&
          animations.some(({ pseudo }) => pseudo?.endsWith("-indicator)")) &&
          animations.filter(({ name }) => name.startsWith("slide-")).length >= 2
        );
      }, direction);
      await expect(tabs.getByRole("tab", { name: label })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    }
  } finally {
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  }
});

for (const width of [320, 1280]) {
  test(`tab controls fit and remain tappable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockHousehold(page);
    for (const [path, name, count] of [
      ["/todos", "To-do assignee", 2],
      ["/jobs", "Job status", 5],
    ] as const) {
      await page.goto(`${previewURL}${path}`);
      const tabs = page.getByRole("tablist", { name });
      await expect(tabs.getByRole("tab")).toHaveCount(count);
      const track = await tabs.boundingBox();
      if (!track) throw new Error(`Missing ${name} tabs`);
      const first = await tabs.getByRole("tab").first().boundingBox();
      if (!first) throw new Error(`Missing first ${name} tab`);
      for (const tab of await tabs.getByRole("tab").all()) {
        const bounds = await tab.boundingBox();
        if (!bounds) throw new Error(`Missing ${name} tab`);
        expect(bounds.width).toBeGreaterThanOrEqual(44);
        expect(bounds.height).toBeGreaterThanOrEqual(44);
        expect(bounds.y).toBeCloseTo(first.y, 0);
        expect(bounds.x).toBeGreaterThanOrEqual(track.x);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(
          track.x + track.width,
        );
      }
      const main = page.getByRole("main");
      expect(await main.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
        0,
      );
    }
  });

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

      test("tabs and mode controls match navigation", async ({ page }) => {
        await page.goto(`${previewURL}/todos`);
        const navigation = page.getByRole("navigation", {
          name: "Main navigation",
        });
        const navTrack = navigation.getByRole("list");
        const selectedNav = navigation.getByRole("link", { name: "To-dos" });
        const tabs = page.getByRole("tablist", { name: "To-do assignee" });
        await expect(tabs).toBeVisible();
        const trackColor = await navTrack.evaluate(
          (el) => getComputedStyle(el).backgroundColor,
        );
        const selectedColor = await selectedNav.evaluate(
          (el) => getComputedStyle(el).backgroundColor,
        );
        await expect(tabs).toHaveCSS("background-color", trackColor);
        const mine = tabs.getByRole("tab", { name: "Mine" });
        const everyone = tabs.getByRole("tab", { name: "Everyone" });
        await expect(mine).toHaveCSS("padding-left", "12px");
        await expect(mine.locator("span").first()).toHaveCSS(
          "background-color",
          selectedColor,
        );
        await mine.focus();
        await page.keyboard.press("ArrowRight");
        await expect(everyone).toBeFocused();
        await expect(everyone).toHaveAttribute("aria-selected", "true");

        await page.goto(`${previewURL}/settings`);
        const mode = page.getByRole("group", { name: "Mode" });
        await expect(mode).toHaveCSS("background-color", trackColor);
        await expect(mode.getByRole("button", { name: "System" })).toHaveCSS(
          "padding-left",
          "12px",
        );
        await expect(mode.locator('[aria-pressed="true"]')).toHaveCSS(
          "background-color",
          selectedColor,
        );
        const alternate = mode.getByRole("button", {
          name: scheme === "light" ? "Dark" : "Light",
        });
        await alternate.click();
        await expect(alternate).toHaveAttribute("aria-pressed", "true");
      });

      test("actions keep their hierarchy and touch targets", async ({
        page,
      }) => {
        await page.goto(`${previewURL}/groceries/${mockGroceryListId}`);
        const edit = page.getByRole("button", { name: "Edit list" });
        const remove = page.getByRole("button", { name: "Delete list" });
        const primary = page.getByRole("button", { name: "Complete trip" });
        for (const action of [edit, remove, primary]) {
          await expect(action).toBeVisible();
          const bounds = await action.boundingBox();
          if (!bounds) throw new Error("Missing grocery action");
          expect(bounds.width).toBeGreaterThanOrEqual(44);
          expect(bounds.height).toBeGreaterThanOrEqual(44);
        }
        for (const action of [edit, remove]) {
          await expect(action).toHaveCSS(
            "background-color",
            "rgba(0, 0, 0, 0)",
          );
          await expect(action).toHaveCSS(
            "border-top-color",
            "rgba(0, 0, 0, 0)",
          );
        }
        const dangerColor = await remove.evaluate(
          (el) => getComputedStyle(el).color,
        );
        await edit.focus();
        await page.keyboard.press("Enter");
        const editor = page.getByRole("dialog", { name: "Edit list" });
        await expect(editor).toBeVisible();
        await editor.getByRole("button", { name: "Close" }).click();
        await remove.click();
        const confirmation = page.getByRole("dialog", {
          name: "Delete this list?",
        });
        await expect(confirmation).toBeVisible();
        const confirm = confirmation.getByRole("button", {
          name: "Delete list",
        });
        expect(
          await confirm.evaluate((el) => getComputedStyle(el).backgroundColor),
        ).toBe(dangerColor);
        await confirmation.getByRole("button", { name: "Cancel" }).click();
        await expect(confirmation).not.toBeVisible();

        await page.goto(`${previewURL}/chores`);
        const done = page.getByRole("button", {
          name: "Done: Take out recycling",
        });
        const skip = page.getByRole("button", {
          name: "Skip: Take out recycling",
        });
        await expect(done).toBeVisible();
        await expect(skip).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(done).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
        for (const action of [done, skip]) {
          const bounds = await action.boundingBox();
          if (!bounds) throw new Error("Missing chore action");
          expect(bounds.width).toBeGreaterThanOrEqual(44);
          expect(bounds.height).toBeGreaterThanOrEqual(44);
        }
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
