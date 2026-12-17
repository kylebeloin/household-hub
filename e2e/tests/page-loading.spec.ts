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
