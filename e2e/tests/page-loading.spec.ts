import { expect, test } from "@playwright/test";

test("renders the first page without waiting for other pages, then preloads them", async ({
  page,
}) => {
  let kioskRequested = false;
  // Never answers the kiosk page's code, so an eager import would keep sign-in from rendering.
  await page.route(
    (url) => url.pathname.includes("KioskPage"),
    () => {
      kioskRequested = true;
    },
  );

  await page.goto("/login");

  await expect(page.getByLabel("Email")).toBeVisible();
  await expect.poll(() => kioskRequested).toBe(true);
});

test("shows a recovery action when a route chunk fails to load", async ({
  page,
}) => {
  const loginChunk = (url: URL) => url.pathname.includes("LoginPage");
  await page.route(loginChunk, (route) => route.abort("failed"));

  await page.goto("/login");

  await expect(page.getByRole("alert")).toHaveText("Couldn't load this page.");
  await expect(page.getByRole("button", { name: "Reload page" })).toBeVisible();

  await page.unroute(loginChunk);
  await page.getByRole("button", { name: "Reload page" }).click();
  await expect(page.getByLabel("Email")).toBeVisible();
});
