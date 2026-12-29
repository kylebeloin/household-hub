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

    test("agenda keeps the first row in place while loading", async ({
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
        await page.goto(`/calendar?date=${startDate}`);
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
  });
}
