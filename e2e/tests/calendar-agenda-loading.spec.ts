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

for (const { width, height, hasTouch, left, right } of [
  { width: 320, height: 568, hasTouch: true, left: 16, right: 16 },
  { width: 768, height: 1024, hasTouch: true, left: 16, right: 16 },
  { width: 820, height: 1180, hasTouch: true, left: 96, right: 24 },
  { width: 1280, height: 800, hasTouch: false, left: 116, right: 44 },
]) {
  test.describe(`Frame at ${width}px`, () => {
    test.use({
      viewport: { width, height },
      hasTouch,
      locale: "en-US",
      serviceWorkers: "block",
    });

    test("aligns the toolbar and timeline and exposes the last slot above Add", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?view=week");
      const main = page.getByRole("main");
      const heading = page.getByRole("banner");
      const dates = main.getByRole("navigation", { name: "Choose day" });
      const add = await bounds(page.getByRole("button", { name: "New event" }));
      await expect(main.getByText("Dentist", { exact: true })).toBeVisible();
      const strip = await bounds(dates);
      expect(strip.x).toBe(left);
      expect(strip.x + strip.width).toBe(width - right);
      expect((await bounds(heading.getByText("May", { exact: true }))).x).toBe(
        left,
      );
      const views = heading.getByRole("group", { name: "View" });
      const labels = await views.getByRole("button").evaluateAll((buttons) =>
        buttons.map((button) => {
          const range = document.createRange();
          range.selectNodeContents(button);
          const { left, right } = range.getBoundingClientRect();
          return {
            left,
            right,
            width: button.clientWidth,
            height: button.clientHeight,
          };
        }),
      );
      expect(labels[0].left).toBe(left);
      const gaps = labels
        .slice(1)
        .map((label, i) => label.left - labels[i].right);
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(4);
      if (hasTouch) {
        for (const label of labels) {
          expect(Math.min(label.width, label.height)).toBeGreaterThanOrEqual(
            44,
          );
        }
      }
      expect((await bounds(heading)).height).toBeLessThanOrEqual(96);
      const filter = await bounds(
        heading
          .getByRole("button", { name: /Filter calendars/ })
          .locator("svg"),
      );
      expect(filter.x + filter.width).toBe(width - right);
      expect(add.x + add.width).toBe(width - right);
      if (width <= 768) {
        const dock = await bounds(
          page
            .getByRole("navigation", { name: "Main navigation" })
            .getByRole("list"),
        );
        expect(dock.x).toBe(strip.x);
        expect(dock.width).toBe(strip.width);
      }

      const frame = await bounds(main);
      const last = main.getByRole("group", { name: "Saturday, May 16" });
      const timeline = await last.evaluate((column) => {
        const scroller = column.closest("[data-fill-height]")?.lastElementChild;
        if (!scroller) throw new Error("Missing timeline");
        const { top, bottom } = scroller.getBoundingClientRect();
        scroller.scrollTop = scroller.scrollHeight;
        return {
          top,
          bottom,
          fits: scroller.scrollHeight === scroller.clientHeight,
        };
      });
      const allDayRow = main
        .getByRole("list", { name: "All day" })
        .locator("..");
      await expect(allDayRow).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      const allDay = await bounds(allDayRow);
      expect(allDay.y - strip.y).toBeLessThanOrEqual(64);
      expect(timeline.top - allDay.y).toBe(32);
      expect(timeline.bottom).toBeCloseTo(frame.y + frame.height - 8, 0);
      expect(
        await main.evaluate((el) => el.scrollHeight - el.clientHeight),
      ).toBe(0);
      if (height === 1180) {
        expect(timeline.fits).toBe(true);
        const hours = main.locator("ol[aria-hidden='true'] > li");
        await expect(hours.first()).toHaveText(/12\sAM/);
        await expect(hours.nth(7)).toHaveText("7");
      }
      const column = await bounds(last);
      expect(column.y + column.height).toBeLessThan(add.y);
      await page.mouse.click(
        column.x + column.width / 2,
        column.y + column.height * (23.75 / 24),
      );
      await expect(
        page.getByRole("dialog", { name: "New event" }),
      ).toContainText(/Saturday, May 16, 11:30\sPM/);
    });
  });
}

for (const { viewport, hasTouch } of [
  { viewport: { width: 390, height: 740 }, hasTouch: true },
  { viewport: { width: 1280, height: 800 }, hasTouch: false },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport, hasTouch, locale: "en-US", serviceWorkers: "block" });

    if (hasTouch) {
      test("compact Month keeps the first date numbers level with Agenda", async ({
        page,
      }) => {
        await mockHousehold(page);
        await page.goto("/calendar");
        const week = page.getByRole("navigation", { name: "Agenda week" });
        const agendaDate = await bounds(week.getByText("14", { exact: true }));
        await page.getByRole("button", { name: "Month", exact: true }).click();
        const firstWeek = page.getByRole("rowgroup").getByRole("row").first();
        const monthDate = await bounds(
          firstWeek.getByText("1", { exact: true }),
        );
        expect(monthDate.y).toBe(agendaDate.y);
      });

      test("compact Month selects a full day of events without leaving the grid", async ({
        page,
      }) => {
        await mockHousehold(page);
        await page.goto("/calendar?view=month");
        const grid = page.getByRole("grid");
        const selected = grid.getByRole("gridcell", { selected: true });
        await expect(selected).toHaveAccessibleName(/May 14, today, 4 events/);
        await expect(
          selected.locator("[aria-hidden='true'] > span"),
        ).toHaveCount(3);
        await expect(grid.getByRole("gridcell")).toHaveCount(42);
        const weeks = grid.getByRole("rowgroup").getByRole("row");
        await expect(weeks.first()).toHaveCSS("border-top-width", "0px");
        expect((await bounds(weeks.nth(1))).height).toBe(46);
        await expect(
          page.getByRole("button", { name: /Dinner at Nana/ }),
        ).toBeVisible();
        const friday = grid.getByRole("gridcell", { name: /Friday, May 15/ });
        await friday.tap();
        await expect(page).toHaveURL(/view=month&date=2026-05-15/);
        await expect(selected).toHaveAccessibleName(/May 15, 2 events/);
        await expect(
          page.getByRole("heading", { name: "Friday 15" }),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: /Grandma visiting/ }),
        ).toHaveCount(1);
        await expect(page.getByRole("button", { name: /Dentist/ })).toHaveCount(
          0,
        );
        const soccer = page.getByRole("button", { name: /Soccer practice/ });
        await soccer.tap();
        const details = page.getByRole("dialog", { name: "Soccer practice" });
        await expect(details).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(soccer).toBeFocused();
        await friday.press("ArrowDown");
        const empty = grid.getByRole("gridcell", { name: /Friday, May 22/ });
        await expect(empty).toBeFocused();
        await expect(selected).toHaveAccessibleName(/May 15/);
        await empty.press("Enter");
        await expect(
          page.getByText("Nothing planned for this day."),
        ).toBeVisible();
        await page.getByRole("button", { name: "Today", exact: true }).click();
        await expect(selected).toHaveAccessibleName(/May 14, today/);
        await page.getByRole("button", { name: "Next month" }).click();
        await expect(grid.getByRole("gridcell")).toHaveCount(35);
        await expect(selected).toHaveAccessibleName(/June 1,/);
      });
    } else {
      test("wide Month keeps individual event actions and day drill-down", async ({
        page,
      }) => {
        await mockHousehold(page);
        await page.goto("/calendar?view=month");
        const today = page.getByRole("gridcell", { name: /May 14, today/ });
        await today.getByRole("button", { name: /Dentist/ }).click();
        await expect(
          page.getByRole("dialog", { name: "Dentist" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
        await today.getByRole("button", { name: /1 more on/ }).click();
        await expect(page).toHaveURL(/\/calendar\?view=day$/);
      });
    }

    test("opens a spanning event, drills into Day and creates at the tapped half hour", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?view=week");
      const trip = page.getByRole("button", { name: /Grandma visiting/ });
      const friday = page.getByRole("button", { name: "Show Friday, May 15" });
      await expect(trip).toHaveCount(1);
      const strip = page.getByRole("navigation", { name: "Choose day" });
      const today = strip.locator('[aria-current="date"]');
      await expect(today.locator("[aria-hidden='true'] > span")).toHaveCount(3);
      await expect(friday.locator("[aria-hidden='true'] > span")).toHaveCount(
        2,
      );
      const title = page.getByText("Dentist", { exact: true });
      const weekTitleSize = await title.evaluate(
        (el) => getComputedStyle(el).fontSize,
      );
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
      await expect(
        strip.getByRole("button", { pressed: true }),
      ).toHaveAccessibleName("Friday, May 15, has events");
      await expect(today).toHaveAccessibleName("Thursday, May 14, has events");
      await expect(today).toHaveAttribute("aria-pressed", "false");
      await expect(today.getByText("14")).toHaveCSS("box-shadow", /inset/);
      await today.click();
      await expect(page).toHaveURL(/\/calendar\?view=day$/);
      await expect(today).toHaveAttribute("aria-pressed", "true");
      await expect(today.getByText("14")).not.toHaveCSS("box-shadow", /inset/);
      const day = page.getByRole("group", { name: "Thursday, May 14" });
      const dentist = day.getByRole("button", { name: /Dentist/ });
      await expect(dentist).toContainText(/11:00\sAM/);
      await expect(title).toHaveCSS("font-size", weekTitleSize);
      await expect(trip.getByText("Grandma visiting")).toHaveCSS(
        "font-size",
        weekTitleSize,
      );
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

    test("date headings align with the columns and stay above the scrolling hours", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?view=week");
      const heading = page.getByRole("button", { name: "Show Friday, May 15" });
      const friday = page.getByRole("group", { name: "Friday, May 15" });
      const trip = page.getByRole("button", { name: /Grandma visiting/ });
      const date = await bounds(heading);
      const column = await bounds(friday);
      const band = await bounds(trip);
      expect(date.x).toBeCloseTo(column.x, 0);
      expect(date.width).toBeCloseTo(column.width, 0);
      const hours = page.locator("main ol[aria-hidden='true'] > li");
      await hours.nth(8).hover();
      await page.mouse.wheel(0, 200);
      await expect
        .poll(async () => (await bounds(friday)).y)
        .toBeLessThan(column.y);
      expect(await bounds(heading)).toEqual(date);
      expect(await bounds(trip)).toEqual(band);
      const scrollTop = await friday.evaluate((element) => {
        for (
          let parent = element.parentElement;
          parent;
          parent = parent.parentElement
        ) {
          if (parent.scrollTop > 0) return parent.getBoundingClientRect().top;
        }
        throw new Error("Expected a scrolling timeline");
      });
      expect(date.y + date.height).toBeLessThanOrEqual(scrollTop);
      expect(band.y + band.height).toBeLessThanOrEqual(scrollTop);
    });

    test("only the first visible hour and noon show the day period", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?view=day");
      const hours = page.locator("main ol[aria-hidden='true'] > li");
      await expect(hours.nth(7)).toHaveText(/7\sAM/);
      await expect(hours.nth(8)).toHaveText("8");
      await expect(hours.nth(12)).toHaveText(/12\sPM/);
      await expect(hours.nth(13)).toHaveText("1");
      await hours.nth(8).hover();
      const interval =
        (await bounds(hours.nth(9))).y - (await bounds(hours.nth(8))).y;
      await page.mouse.wheel(0, interval);
      await expect(hours.nth(8)).toHaveText(/8\sAM/);
      await expect(hours.nth(9)).toHaveText("9");
    });

    test("Today appears beside the filter without shifting the month or week", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar");
      const header = page.getByRole("banner");
      const month = header.getByText("May", { exact: true });
      const jump = header.getByRole("button", { name: "Today", exact: true });
      const filter = header.getByRole("button", { name: /Filter calendars/ });
      const today = page.getByRole("heading", { name: "Today", exact: true });
      const week = page.getByRole("navigation", { name: "Agenda week" });
      const visit = page.getByRole("button", { name: /Grandma visiting/ });

      await expect(visit).toHaveCount(1);
      await expect(visit).toHaveAccessibleName(
        /May 14\s*–\s*15 Grandma visiting/,
      );
      await expect(visit).not.toHaveAccessibleName(/Family calendar/);
      await expect(
        page.getByRole("button", { name: /School drop-off/ }),
      ).toHaveAccessibleName(/School calendar/);
      await expect(today).toBeVisible();
      await expect(jump).toHaveCount(0);
      const monthBefore = await bounds(month);
      const weekBefore = await bounds(week);

      await week
        .getByRole("button", { name: "Friday, May 15, has events" })
        .click();
      await expect(page).toHaveURL(/\/calendar\?date=2026-05-15$/);
      await expect(today).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Fri 15" })).toBeVisible();
      await expect(visit).toHaveCount(1);
      await expect(jump).toBeVisible();
      expect(await bounds(month)).toEqual(monthBefore);
      expect(await bounds(week)).toEqual(weekBefore);
      const action = await bounds(jump);
      const filterBox = await bounds(filter);
      await expect(jump).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(jump).toHaveCSS("border-top-width", "0px");
      if (hasTouch) {
        expect(action.width).toBeGreaterThanOrEqual(44);
        expect(action.height).toBeGreaterThanOrEqual(44);
      }
      expect(action.x + action.width).toBeLessThanOrEqual(filterBox.x);
      expect(filterBox.x - action.x - action.width).toBeLessThanOrEqual(12);
      expect(action.y + action.height / 2).toBeCloseTo(
        monthBefore.y + monthBefore.height / 2,
        0,
      );
      await jump.click();
      await expect(page).toHaveURL(/\/calendar$/);
      await expect(today).toBeVisible();
      await expect(jump).toHaveCount(0);
    });

    test("the filter distinguishes unsaved changes from saved hidden calendars", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.route("**/api/me/settings", (route) =>
        route.fulfill({
          json: {
            color: null,
            avatarUrl: null,
            timezone: null,
            ...route.request().postDataJSON(),
          },
        }),
      );
      await page.goto("/calendar");
      const filter = page.locator('header button[aria-haspopup="dialog"]');
      const dialog = page.getByRole("dialog", { name: "Filter calendars" });
      const school = dialog.getByRole("checkbox", { name: "School" });
      const dot = () =>
        filter.evaluate((button) => {
          const style = getComputedStyle(button, "::after");
          return style.content === "none" ? null : style.backgroundColor;
        });
      await expect(filter).toHaveAccessibleName(
        "Filter calendars, 2 of 2 shown",
      );
      expect(await dot()).toBeNull();
      await filter.click();
      await expect(filter).toHaveCSS("border-radius", "50%");
      await school.uncheck();
      await expect(filter).toHaveAttribute(
        "aria-label",
        /1 of 2 shown, unsaved/,
      );
      const unsaved = await dot();
      expect(unsaved).not.toBeNull();
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(filter).toHaveAttribute(
        "aria-label",
        "Filter calendars, 1 of 2 shown",
      );
      const saved = await dot();
      expect(saved).not.toBeNull();
      expect(saved).not.toBe(unsaved);
      await school.check();
      await expect(filter).toHaveAttribute(
        "aria-label",
        /2 of 2 shown, unsaved/,
      );
      expect(await dot()).toBe(unsaved);
      await dialog.getByRole("button", { name: "Reset" }).click();
      await page.keyboard.press("Escape");
      await expect(filter).toHaveAttribute("aria-expanded", "false");
      expect(await dot()).toBe(saved);
    });

    test("shows view choices below the month alongside date navigation, separately from filters", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar");
      const header = page.getByRole("banner");
      const dates = header.getByRole("navigation", { name: "Calendar dates" });
      const filter = header.getByRole("button", { name: /Filter calendars/ });
      const views = header.getByRole("group", { name: "View" });
      const school = page.getByRole("button", { name: /School drop-off/ });
      const fridayDots = page
        .getByRole("navigation", { name: "Agenda week" })
        .getByRole("button", { name: /Friday, May 15/ })
        .locator("[aria-hidden='true'] > span");
      await expect(fridayDots).toHaveCount(2);
      await expect(school).toHaveAccessibleName(/School calendar Sam/);
      await expect(header.getByText("May", { exact: true })).toBeVisible();
      await expect(views).toBeVisible();
      const viewBox = await bounds(views);
      expect(viewBox.x + viewBox.width).toBeLessThanOrEqual(
        (await bounds(dates)).x,
      );
      if (hasTouch) await school.tap();
      else await school.click();
      await expect(
        page.getByRole("dialog", { name: "School drop-off" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await filter.click();
      const dialog = page.getByRole("dialog", { name: "Filter calendars" });
      await expect(dialog.getByRole("group", { name: "View" })).toHaveCount(0);
      await expect(
        dialog.getByRole("button", { name: "Manage calendars" }),
      ).toBeVisible();
      await dialog.getByRole("checkbox", { name: "School" }).uncheck();
      await page.keyboard.press("Escape");
      await expect(school).toHaveCount(0);
      await expect(fridayDots).toHaveCount(1);
      await expect(views).toBeVisible();
      expect((await bounds(views)).y).toBeGreaterThan((await bounds(filter)).y);
      const weekLabel = hasTouch ? "3 days" : "Week";
      await expect(views.getByRole("button")).toHaveText([
        "Day",
        weekLabel,
        "Month",
        "Agenda",
      ]);
      await views.getByRole("button", { name: weekLabel }).click();
      await expect(page).toHaveURL(/view=week/);
      await expect(
        views.getByRole("button", { pressed: true }),
      ).toHaveAccessibleName(weekLabel);
      const range = hasTouch ? "May 14 – 16" : "May 10 – 16";
      await expect(dates).toContainText(range);
      await dates.getByRole("button", { name: /^Next / }).click();
      await expect(dates).toContainText(
        hasTouch ? "May 17 – 19" : "May 17 – 23",
      );
      await dates.getByRole("button", { name: /^Previous / }).click();
      await expect(dates).toContainText(range);
    });

    test("the dock keeps Home, Chores and account actions under More", async ({
      page,
    }) => {
      await mockHousehold(page);
      await page.goto("/calendar?theme=aurora-prism");
      const dock = page.getByRole("navigation", { name: "Main navigation" });
      const links = dock.getByRole("link");
      await expect(links).toHaveCount(3);
      await expect(links.nth(0)).toHaveAccessibleName("Calendar");
      await expect(links.nth(1)).toHaveAccessibleName("Groceries");
      await expect(links.nth(2)).toHaveAccessibleName("To-dos");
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

    for (const theme of ["aurora", "aurora-prism"]) {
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
