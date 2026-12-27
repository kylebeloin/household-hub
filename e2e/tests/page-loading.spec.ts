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
  await expect(page.getByText(/^Reference: [A-Za-z0-9-]{8}$/)).toBeVisible();

  const logRequest = page.waitForRequest((request) =>
    request.url().endsWith("/api/client-logs"),
  );
  const logResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/client-logs"),
  );
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  const [request, response] = await Promise.all([logRequest, logResponse]);
  expect(response.status()).toBe(204);
  expect(request.postDataJSON()).toEqual(
    expect.objectContaining({
      entries: expect.arrayContaining([
        expect.objectContaining({
          event: "chunk_load_failed",
          fields: expect.objectContaining({
            "client.reference": expect.any(String),
          }),
        }),
      ]),
    }),
  );

  await page.unroute(loginChunk);
  await page.getByRole("button", { name: "Reload page" }).click();
  await expect(page.getByLabel("Email")).toBeVisible();
});
