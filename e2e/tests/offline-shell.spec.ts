import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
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

test("keeps a controlled tab on the shell cached by its active worker", async ({
  page,
  context,
}) => {
  const worker = await readFile(
    new URL("../../frontend/sw.js", import.meta.url),
    "utf8",
  );
  let release = 1;
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://localhost").pathname;
    if (path === "/sw.js") {
      response.setHeader("content-type", "text/javascript");
      response.end(
        `const revision = '${release}'; const shell = '/shell-${release}.html'; const assets = ['/page-${release}.js'];\n${worker}`,
      );
    } else if (path === `/page-${release}.js`) {
      response.setHeader("content-type", "text/javascript");
      response.end(`export const release = ${release}`);
    } else if (path === "/" || path === `/shell-${release}.html`) {
      response.setHeader("content-type", "text/html");
      response.end(`<body data-release="${release}">Release ${release}</body>`);
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("The offline shell test server did not start");
  const origin = `http://127.0.0.1:${address.port}`;

  try {
    await page.goto(origin);
    await page.evaluate(() => navigator.serviceWorker.register("/sw.js"));
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
      )
      .toBe(true);

    release = 2;
    const next = await context.newPage();
    await next.goto(origin);
    await next.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) throw new Error("Service worker registration missing");
      await registration.update();
    });
    await expect
      .poll(() =>
        next.evaluate(async () =>
          Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
        ),
      )
      .toBe(true);
    await context.setOffline(true);

    await expect
      .poll(() =>
        next.evaluate(async () => ({
          shellRelease: document.body.dataset.release,
          oldAssetCached: Boolean(await caches.match("/page-1.js")),
        })),
      )
      .toEqual({ shellRelease: "1", oldAssetCached: true });
  } finally {
    await context.close();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
