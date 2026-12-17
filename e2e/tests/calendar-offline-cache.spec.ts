import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("calendar events survive a reload when the event request loses the network", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);

  const calendarId = randomUUID();
  const date = "2026-12-08";
  const stamp = "2026-12-08T17:00:00Z";
  await page.route("**/api/calendars", (route) =>
    route.fulfill({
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
  let offline = false;
  await page.route("**/api/events?*", (route) =>
    offline
      ? route.abort("internetdisconnected")
      : route.fulfill({
          json: [
            {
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
            },
          ],
        }),
  );

  await page.goto(`/calendar?date=${date}`);
  const appointment = page.getByRole("button", { name: /Offline dentist/ });
  await expect(appointment).toBeVisible();
  offline = true;
  await page.reload();
  await expect(appointment).toBeVisible();
});
