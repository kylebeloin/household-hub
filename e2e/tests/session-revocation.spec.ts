import {
  expect,
  request as apiRequest,
  test,
  type Page,
} from "@playwright/test";

// A seeded member, so revoking its sessions never signs out the seeded admin a developer uses.
const email = "riley@household.test";
const password = "household-hub-seed";
const minHiddenMs = 30_000;

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function openTodos(page: Page) {
  await page.goto("/todos");
  await expect(page.getByRole("button", { name: "Add a to-do" })).toBeVisible();
}

/** Signs out every device from a separate client, as "Sign out everywhere" on another device does. */
async function revokeSessionsElsewhere(baseURL: string) {
  const otherDevice = await apiRequest.newContext({ baseURL });
  const credentials = Buffer.from(`${email}:${password}`).toString("base64");
  const login = await otherDevice.post("/api/auth/login", {
    headers: { Authorization: `Basic ${credentials}` },
  });
  expect(login.status()).toBe(200);
  const { id } = (await login.json()) as { id: string };
  const revoke = await otherDevice.post("/api/auth/logout-all", {
    headers: { "X-Expected-User-Id": id },
  });
  expect(revoke.status()).toBe(204);
  await otherDevice.dispose();
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((isHidden) => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => isHidden,
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => (isHidden ? "hidden" : "visible"),
    });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

async function expectSignedOut(page: Page) {
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
}

test.describe("a session revoked on another device", () => {
  test("is signed out when changing its password from Settings", async ({
    page,
    baseURL,
  }) => {
    await signIn(page);
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Account security" }),
    ).toBeVisible();
    await revokeSessionsElsewhere(baseURL!);
    await page.getByLabel("Current password").fill(password);
    await page.getByLabel("New password", { exact: true }).fill(password);
    await page.getByLabel("Confirm new password").fill(password);
    const rejected = page.waitForResponse((response) =>
      response.url().endsWith("/api/auth/password"),
    );
    await page.getByRole("button", { name: "Change password" }).click();

    expect((await rejected).status()).toBe(401);
    await expectSignedOut(page);
  });

  test("is signed out on its next household request", async ({
    page,
    baseURL,
  }) => {
    await signIn(page);
    await openTodos(page);

    await page.getByRole("button", { name: "Add a to-do" }).click();
    await revokeSessionsElsewhere(baseURL!);
    const rejected = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/todos") &&
        response.request().method() === "POST",
    );
    await page.getByLabel("Title").fill("Added after revocation");
    await page.getByRole("button", { name: "Add to-do" }).click();

    expect((await rejected).status()).toBe(401);
    await expectSignedOut(page);
  });

  test("is signed out when the app returns to the foreground", async ({
    page,
    baseURL,
  }) => {
    await page.clock.install();
    await signIn(page);
    await openTodos(page);

    await revokeSessionsElsewhere(baseURL!);
    await setHidden(page, true);
    await page.clock.fastForward(minHiddenMs + 1000);
    const recheck = page.waitForResponse((response) =>
      response.url().endsWith("/api/auth/me"),
    );
    await setHidden(page, false);

    expect((await recheck).status()).toBe(401);
    await expectSignedOut(page);
  });
});

test("an incorrect current password keeps Settings usable and the session signed in", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings");
  await page.getByLabel("Current password").fill("incorrect password");
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Confirm new password").fill(password);
  const rejected = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/password"),
  );
  await page.getByRole("button", { name: "Change password" }).click();

  const response = await rejected;
  expect(response.status()).toBe(401);
  expect(await response.json()).toMatchObject({
    code: "INCORRECT_CURRENT_PASSWORD",
  });
  await expect(page.getByText("Current password is incorrect.")).toBeVisible();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(
    page.getByRole("button", { name: "Change password" }),
  ).toBeEnabled();
});

test("a valid session stays signed in when the app returns to the foreground", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page);
  await openTodos(page);

  await setHidden(page, true);
  await page.clock.fastForward(minHiddenMs + 1000);
  const recheck = page.waitForResponse((response) =>
    response.url().endsWith("/api/auth/me"),
  );
  await setHidden(page, false);

  expect((await recheck).status()).toBe(200);
  await expect(page).toHaveURL(/\/todos$/);
  await expect(page.getByRole("button", { name: "Add a to-do" })).toBeVisible();
});
