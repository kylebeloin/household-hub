import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const password = "household-hub-seed";
const date = "2026-12-08";
const calendarUrl = `/calendar?date=${date}`;
const eventListUrl = "**/api/events?*";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function openCachedCalendar(page: Page) {
  await signIn(page);
  const calendarId = randomUUID();
  const stamp = "2026-12-08T17:00:00Z";
  const event = {
    id: randomUUID(),
    calendarId,
    title: "Offline dentist",
    location: null,
    timezone: "UTC",
    rrule: null,
    attendeeUserIds: [],
    createdBy: null,
    createdAt: stamp,
    updatedAt: stamp,
    allDay: true,
    startDate: date,
    endDate: "2026-12-09",
    originalStart: date,
  };
  const offline = { calendars: false, events: false };
  await page.route("**/api/calendars", (route) =>
    offline.calendars
      ? route.abort("internetdisconnected")
      : route.fulfill({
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
        }),
  );
  await page.route(eventListUrl, (route) =>
    offline.events
      ? route.abort("internetdisconnected")
      : route.fulfill({ json: [event] }),
  );

  await page.goto(calendarUrl);
  const appointment = page.getByRole("button", { name: /Offline dentist/ });
  await expect(appointment).toBeVisible();
  offline.calendars = true;
  offline.events = true;
  await page.reload();
  await expect(appointment).toBeVisible();
  await expect(
    page.getByText(/^Offline\. Showing data last saved /),
  ).toBeVisible();
  return {
    appointment,
    event,
    allowCalendarRequests: () => {
      offline.calendars = false;
    },
  };
}

test("shows offline status when calendar data has never been saved", async ({
  page,
}) => {
  await signIn(page);
  await page.route("**/api/calendars", (route) =>
    route.abort("internetdisconnected"),
  );
  await page.goto(calendarUrl);

  await expect(page.getByText(/^Offline\./)).toBeVisible();
  await expect(
    page.getByText("We couldn't load your calendars. Please try again."),
  ).toBeVisible();
});

test("keeps offline status until the API answers after the network interface returns", async ({
  page,
  context,
}) => {
  await signIn(page);
  await page.goto(calendarUrl);
  const banner = page.getByText(/^Offline\./);
  let apiReachable = false;
  await page.route("**/api/health", (route) =>
    apiReachable ? route.continue() : route.abort("internetdisconnected"),
  );

  await context.setOffline(true);
  await expect(banner).toBeVisible();
  const healthFailed = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith("/api/health"),
  );
  await context.setOffline(false);
  await healthFailed;
  await expect(banner).toBeVisible();

  apiReachable = true;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(banner).toBeHidden();
});

test("signing out clears saved calendar events for the next sign-in", async ({
  page,
}) => {
  const { appointment, allowCalendarRequests } = await openCachedCalendar(page);

  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page);
  allowCalendarRequests();
  await page.goto(calendarUrl);

  await expect(
    page.getByText("Unable to load events.", { exact: true }),
  ).toBeVisible();
  await expect(appointment).toHaveCount(0);
});

test("an incorrect current password preserves saved calendar events", async ({
  page,
}) => {
  const { appointment } = await openCachedCalendar(page);

  await page.goto("/settings");
  await page.getByLabel("Current password").fill("incorrect password");
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Confirm new password").fill(password);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Current password is incorrect.")).toBeVisible();

  await page.goto(calendarUrl);
  await expect(appointment).toBeVisible();
});

test("deleting an event preserves the offline household and calendar metadata", async ({
  page,
}) => {
  const { appointment, event } = await openCachedCalendar(page);
  await page.route("**/api/household", (route) =>
    route.abort("internetdisconnected"),
  );
  await page.reload();
  await expect(appointment).toBeVisible();

  const remaining = { ...event, id: randomUUID(), title: "Offline checkup" };
  let serveUpdatedEvents = false;
  await page.route(eventListUrl, (route) =>
    serveUpdatedEvents
      ? route.fulfill({ json: [remaining] })
      : route.fallback(),
  );
  await page.route(`**/api/events/${event.id}`, (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    serveUpdatedEvents = true;
    return route.fulfill({ status: 204 });
  });

  await appointment.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete", exact: true })
    .click();

  const checkup = page.getByRole("button", { name: /Offline checkup/ });
  await expect(checkup).toBeVisible();
  await expect(appointment).toHaveCount(0);

  serveUpdatedEvents = false;
  await page.reload();
  await expect(checkup).toBeVisible();
  await expect(appointment).toHaveCount(0);
});

test("requests an unsaved range once while offline, then on each retry", async ({
  page,
}) => {
  await openCachedCalendar(page);
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/events?")) requests += 1;
  });
  const failure = page.getByText("Unable to load events.", { exact: true });

  const dates = page.getByRole("navigation", { name: "Calendar dates" });
  await dates.getByRole("button", { name: /^Next / }).click();
  await expect(failure).toBeVisible();
  await expect(dates).toContainText("Dec 22, 2026 – Jan 4, 2027");
  // Waits for repeated requests, which arrive within milliseconds when they occur.
  await page.waitForTimeout(1_000);
  expect(requests).toBe(1);

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(failure).toBeVisible();
  await page.waitForTimeout(1_000);
  expect(requests).toBe(2);
});
