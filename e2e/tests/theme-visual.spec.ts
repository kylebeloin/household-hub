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
  ["calendar-agenda", "/calendar"],
  ["calendar-day", "/calendar?view=day"],
  ["calendar-3-day", "/calendar?view=week"],
  ["calendar-month", "/calendar?view=month"],
  ["todos", "/todos"],
  ["groceries-list", `/groceries/${mockGroceryListId}`],
  ["chores", "/chores"],
  ["household", "/household"],
  ["settings", "/settings"],
];

const themes = ["classic", "aurora", "aurora-prism"];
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
