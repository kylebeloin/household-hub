import { randomUUID } from "node:crypto";
import { expect, test, type Locator } from "@playwright/test";
import { mockHousehold } from "./helpers/mockHousehold.js";

async function bounds(locator: Locator) {
  return locator.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
}

function holdResponse() {
  let release: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release: () => release() };
}

for (const { viewport, hasTouch } of [
  { viewport: { width: 390, height: 740 }, hasTouch: true },
  { viewport: { width: 1280, height: 800 }, hasTouch: false },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport, hasTouch, locale: "en-US", serviceWorkers: "block" });

    test("Aurora opens a spanning event, drills into Day and creates at the tapped half hour", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?theme=aurora&view=week");
      const trip = page.getByRole("button", { name: /Grandma visiting/ });
      const friday = page.getByRole("button", { name: "Show Friday, May 15" });
      await expect(trip).toHaveCount(1);
      expect((await bounds(trip)).width).toBeCloseTo(
        2 * (await bounds(friday)).width,
        0,
      );
      await trip.click();
      await expect(
        page.getByRole("dialog", { name: "Grandma visiting" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await friday.click();
      await expect(page).toHaveURL(/view=day&date=2026-05-15/);
      const strip = page.getByRole("navigation", { name: "Choose day" });
      await expect(
        strip.getByRole("button", { pressed: true }),
      ).toHaveAccessibleName("Friday, May 15, has events");
      await strip
        .getByRole("button", { name: "Thursday, May 14, has events" })
        .click();
      await expect(page).toHaveURL(/\/calendar\?view=day$/);
      const day = page.getByRole("group", { name: "Thursday, May 14" });
      const dentist = day.getByRole("button", { name: /Dentist/ });
      await expect(dentist).toContainText(/11:00\sAM/);
      await expect(dentist).toBeInViewport({ ratio: 1 });
      const column = await bounds(day);
      const x = column.x + column.width / 2;
      const y = column.y + column.height * (12.75 / 24);
      if (hasTouch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await expect(
        page.getByRole("dialog", { name: "New event" }),
      ).toContainText(/Thursday, May 14, 12:30\sPM/);
    });

    test("agenda offers Jump to today only away from today", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar");
      const jump = page.getByRole("button", { name: "Jump to today" });
      const today = page.getByRole("heading", { name: "Today Thu, May 14" });
      const week = page.getByRole("navigation", { name: "Agenda week" });
      const visit = page.getByRole("button", { name: /Grandma visiting/ });

      await expect(visit).toHaveCount(1);
      await expect(visit).toHaveText(/Grandma visiting\s*May 14\s*–\s*15/);
      await expect(visit).not.toContainText("Family");
      await expect(
        page.getByRole("button", { name: /School drop-off/ }),
      ).toContainText("School");
      await expect(today).toBeVisible();
      await expect(jump).toHaveCount(0);

      await week
        .getByRole("button", { name: "Friday, May 15, has events" })
        .click();
      await expect(page).toHaveURL(/\/calendar\?date=2026-05-15$/);
      await expect(today).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Fri 15" })).toBeVisible();
      await expect(visit).toHaveCount(1);
      await expect(jump).toBeVisible();
      await jump.click();
      await expect(page).toHaveURL(/\/calendar$/);
      await expect(today).toBeVisible();
      await expect(jump).toHaveCount(0);
    });

    test("Aurora expands the current view below the month, separately from filters", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?theme=aurora");
      const header = page.getByRole("banner");
      const switcher = header.getByRole("button", { name: /change view/ });
      const filter = header.getByRole("button", { name: /Filter calendars/ });
      const views = header.getByRole("group", { name: "View" });
      const school = page.getByRole("button", { name: /School drop-off/ });
      await expect(school).toHaveAccessibleName(/School calendar Sam/);
      await expect(header).toContainText("May 2026");
      await expect(views).toBeHidden();
      expect((await bounds(switcher)).x).toBeLessThan((await bounds(filter)).x);
      await switcher.click();
      if (hasTouch) await school.tap();
      else await school.click();
      await expect(
        page.getByRole("dialog", { name: "School drop-off" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(views).toBeHidden();
      await switcher.click();
      await filter.click();
      const dialog = page.getByRole("dialog", { name: "Filter calendars" });
      await expect(dialog.getByRole("group", { name: "View" })).toHaveCount(0);
      await expect(
        dialog.getByRole("button", { name: "Manage calendars" }),
      ).toBeVisible();
      await dialog.getByRole("checkbox", { name: "School" }).uncheck();
      await page.keyboard.press("Escape");
      await expect(views).toBeHidden();
      await expect(school).toHaveCount(0);
      await switcher.click();
      await expect(views).toBeVisible();
      expect((await bounds(views)).y).toBeGreaterThan(
        (await bounds(switcher)).y,
      );
      const weekLabel = hasTouch ? "3 days" : "Week";
      await expect(views.getByRole("button")).toHaveText([
        "Day",
        weekLabel,
        "Month",
        "Agenda",
      ]);
      await views.getByRole("button", { name: weekLabel }).click();
      await expect(page).toHaveURL(/view=week/);
      await expect(switcher).toHaveAccessibleName(`${weekLabel}, change view`);
      await expect(views).toBeHidden();
      await switcher.click();
      await page.keyboard.press("Escape");
      await expect(switcher).toBeFocused();
      await expect(views).toBeHidden();
    });

    test("Aurora's dock keeps Home, Chores and account actions under More", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?theme=aurora-prism");
      const dock = page.getByRole("navigation", { name: "Main navigation" });
      await expect(dock.getByRole("link")).toHaveText([
        "Calendar",
        "Groceries",
        "To-dos",
      ]);
      const add = await bounds(page.getByRole("button", { name: "New event" }));
      const nav = await bounds(dock);
      if (hasTouch) expect(add.y + add.height).toBeLessThan(nav.y);
      else expect(nav.x + nav.width).toBeLessThan(add.x);
      await dock.getByRole("button", { name: "More" }).click();
      await expect(
        page.getByRole("button", { name: "Sign out" }),
      ).toBeVisible();
      const account = page.getByRole("navigation", { name: "Account" });
      await expect(account.getByRole("link", { name: "Home" })).toBeVisible();
      await expect(
        account.getByRole("link", { name: "Settings" }),
      ).toBeVisible();
      await account.getByRole("link", { name: "Chores" }).click();
      await expect(page).toHaveURL(/\/chores$/);
    });

    for (const theme of ["classic", "aurora-prism"]) {
      test(`${theme} agenda keeps the first row in place while loading`, async ({
        page,
      }) => {
        await page.goto("/login");
        await page.getByLabel("Email").fill("riley@household.test");
        await page.getByLabel("Password").fill("household-hub-seed");
        await page.getByRole("button", { name: "Sign in" }).click();
        await expect(page).not.toHaveURL(/\/login/);

        const calendarId = randomUUID();
        const stamp = "2026-12-08T17:00:00Z";
        const startDate = "2026-12-08";
        await page.clock.setFixedTime("2026-12-07T12:00:00Z");
        const calendars = holdResponse();
        const events = holdResponse();
        await page.route("**/api/calendars", async (route) => {
          await calendars.promise;
          await route.fulfill({
            json: [
              {
                id: calendarId,
                householdId: route.request().headers()["x-household-id"],
                name: "Family",
                ownerUserId: null,
                color: "#7fc4b5",
                source: "local",
                readOnly: false,
                createdAt: stamp,
                updatedAt: stamp,
              },
            ],
          });
        });
        await page.route("**/api/events?*", async (route) => {
          await events.promise;
          await route.fulfill({
            json: [
              {
                id: randomUUID(),
                calendarId,
                title: "Dentist",
                location: null,
                timezone: "UTC",
                rrule: null,
                attendeeUserIds: [],
                createdBy: null,
                createdAt: stamp,
                updatedAt: stamp,
                allDay: true,
                startDate,
                endDate: "2026-12-09",
                originalStart: startDate,
              },
            ],
          });
        });

        try {
          await page.goto(`/calendar?date=${startDate}&theme=${theme}`);
          const loading = page
            .getByRole("status")
            .filter({ hasText: "Loading events" });
          const placeholder = loading
            .locator('li[aria-hidden="true"] > div')
            .first();
          await expect(placeholder).toBeVisible();
          await expect(
            loading.getByRole("heading", { name: "Tue 8" }),
          ).toBeVisible();
          const loadingCalendars = await bounds(placeholder);

          calendars.release();
          await expect(
            page.getByRole("button", { name: "New event" }),
          ).toBeVisible();
          const loadingEvents = await bounds(placeholder);

          events.release();
          const ready = await bounds(
            page.getByRole("button", { name: /Dentist/ }),
          );
          expect(loadingEvents).toEqual(ready);
          expect(loadingCalendars).toEqual(ready);
        } finally {
          calendars.release();
          events.release();
        }
      });
    }
  });
}
