import { expect, test } from "@playwright/test";

const calendarUrl = "/calendar?date=2026-12-08";

test("opens a saved calendar deep link in a new tab without network access", async ({
  page,
  context,
}) => {
  await page.goto(calendarUrl);
  await page.getByLabel("Email").fill("riley@household.test");
  await page.getByLabel("Password").fill("household-hub-seed");
  const savedEvents = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/events" && response.ok(),
  );
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/calendar\?date=2026-12-08$/);
  await savedEvents;
  await expect(
    page.getByRole("button", { name: /Plumber visit/ }).first(),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);

  await page.close();
  await context.setOffline(true);
  const reopened = await context.newPage();
  const document = await reopened.goto(`${calendarUrl}#saved`);

  expect(document?.fromServiceWorker()).toBe(true);
  await expect(reopened).toHaveURL(/\/calendar\?date=2026-12-08#saved$/);
  await expect(
    reopened.getByRole("button", { name: /^Account menu for Riley/ }),
  ).toBeVisible();
  await expect(
    reopened.getByRole("button", { name: /Plumber visit/ }).first(),
  ).toBeVisible();
  await expect(
    reopened.getByText(/^Offline\. Showing data last saved /),
  ).toBeVisible();
  await expect(reopened.getByText("Unable to load events.")).toHaveCount(0);

  await context.setOffline(false);
  await reopened
    .getByRole("button", { name: /^Account menu for Riley/ })
    .click();
  await reopened.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(reopened).toHaveURL(/\/login$/);
  await reopened.close();

  await context.setOffline(true);
  const signedOut = await context.newPage();
  await signedOut.goto(calendarUrl);
  await expect(
    signedOut
      .getByRole("main")
      .getByText("Unable to check your session.", { exact: true }),
  ).toBeVisible();
  await expect(
    signedOut.getByRole("button", { name: /Plumber visit/ }),
  ).toHaveCount(0);
});
