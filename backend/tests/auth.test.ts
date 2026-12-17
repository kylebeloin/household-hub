import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { test } from "node:test";
import express from "express";
import { createApp, requireAdmin, requireAuth } from "../src/app";
import { Admin, Controller, Get, Protected } from "../src/decorators";
import { currentRequest, errorHandler } from "../src/middleware";
import { readConfig } from "../src/config";
import { Tokens } from "../src/container";
import { MockPostgresUserRepository } from "../src/repositories/user/PostgresUserRepository.mock";
import { AuthService } from "../src/services/auth";
import { loadControllers } from "../src/utils/routerLoader";
import { createTestContainer } from "./testContainer";
import { withServer } from "./testServer";

const secret = "test-secret-with-at-least-32-characters";
const password = "correct horse 🔑 battery";

function signed(payload: string): string {
  const body = Buffer.from(payload).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

test("configuration requires a secret and validates settings", () => {
  const credentialsKey = "ab".repeat(32);
  assert.throws(
    () => readConfig({ DATABASE_URL: "postgres://db" }),
    /SESSION_SECRET/,
  );
  for (const key of [undefined, "ab".repeat(31), "zz".repeat(32)]) {
    assert.throws(
      () =>
        readConfig({
          DATABASE_URL: "postgres://db",
          SESSION_SECRET: secret,
          CREDENTIALS_KEY: key,
        }),
      /CREDENTIALS_KEY/,
    );
  }
  assert.throws(
    () =>
      readConfig({
        DATABASE_URL: "postgres://db",
        SESSION_SECRET: secret,
        CREDENTIALS_KEY: credentialsKey,
        COOKIE_SECURE: "yes",
      }),
    /COOKIE_SECURE/,
  );
  assert.equal(
    readConfig({
      DATABASE_URL: "postgres://db",
      SESSION_SECRET: secret,
      CREDENTIALS_KEY: credentialsKey,
    }).cookieSecure,
    false,
  );
});

test("auth creates public users, hashes passwords and validates signed sessions before lookup", async () => {
  const repository = new MockPostgresUserRepository();
  const auth = new AuthService(repository, secret);
  const user = await auth.createUser({
    email: "  User@Example.com ",
    password,
    displayName: "Ada",
    role: "admin",
    householdId: null,
  });
  assert.equal(user.email, "user@example.com");
  assert(!("passwordHash" in user));
  assert.notEqual(repository.credentials?.passwordHash, password);
  assert.equal(await auth.login("missing@example.com", password), null);
  assert.equal(await auth.login(user.email, "wrong password"), null);
  const login = await auth.login(user.email, password);
  assert(login);
  assert.deepEqual(await auth.currentSession(login.token), {
    user,
    expiresAt: login.expiresAt,
  });
  repository.lookups = 0;
  const bad = [
    "",
    "a.b",
    `${login.token}x`,
    `${login.token.slice(0, -1)}!`,
    signed("not json"),
    signed(JSON.stringify({ id: user.id, exp: 1 })),
    signed(
      JSON.stringify({
        id: "invalid",
        exp: Math.floor(Date.now() / 1000) + 60,
      }),
    ),
    signed(JSON.stringify({ id: randomUUID(), exp: "tomorrow" })),
  ];
  for (const token of bad) assert.equal(await auth.currentSession(token), null);
  assert.equal(repository.lookups, 0);
});

test("auth HTTP contract, UTF-8 credentials, cookie security, and generic errors", async () => {
  const repository = new MockPostgresUserRepository();
  const auth = new AuthService(repository, secret);
  const user = await auth.createUser({
    email: "user@example.com",
    password,
    displayName: "Ada",
    role: "member",
    householdId: null,
  });
  const app = createApp(
    createTestContainer({ cookieSecure: true }).singleton(
      Tokens.auth,
      () => auth,
    ),
  );
  await withServer(app, async (base) => {
    const get = () => fetch(`${base}/api/auth/me`);
    assert.equal((await get()).status, 401);
    for (const value of [
      "Basic !!!",
      "Basic /w==",
      `Basic ${Buffer.from(`user@example.com:bad`).toString("base64")}`,
    ]) {
      const response = await fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: { authorization: value },
      });
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { error: "Unauthorized" });
    }
    const response = await fetch(`${base}/api/auth/login?query=1`, {
      method: "POST",
      headers: {
        origin: "http://localhost:5173",
        authorization: `Basic ${Buffer.from(`user@example.com:${password}`, "utf8").toString("base64")}`,
      },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), user);
    const cookie = response.headers.get("set-cookie");
    assert(cookie);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Secure/);
    const session = cookie.split(";")[0];
    const [payload] = session.slice("session=".length).split(".");
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    assert.equal(response.headers.get("x-session-expires-at"), String(exp));
    const current = await fetch(`${base}/api/auth/me`, {
      headers: { cookie: session },
    });
    assert.equal(current.headers.get("x-session-expires-at"), String(exp));
    assert.deepEqual(await current.json(), user);
    assert.equal(
      (
        await fetch(`${base}/api/auth/me`, {
          headers: { cookie: "session=%broken" },
        })
      ).status,
      401,
    );
    assert.equal(
      (await fetch(`${base}/api/auth/me`, { method: "POST" })).status,
      405,
    );
    const logout = await fetch(`${base}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: session },
    });
    assert.equal(logout.status, 204);
    assert.match(
      logout.headers.get("set-cookie") ?? "",
      /Expires=Thu, 01 Jan 1970/,
    );
    assert.equal((await get()).status, 401);
  });
});

test("password changes and logout-all revoke copied cookies and check stale users", async () => {
  const repository = new MockPostgresUserRepository();
  const auth = new AuthService(repository, secret);
  const user = await auth.createUser({
    email: "security@example.com",
    password,
    displayName: "Ada",
    role: "member",
    householdId: null,
  });
  const login = await auth.login(user.email, password);
  assert(login);
  const app = createApp(
    createTestContainer().singleton(Tokens.auth, () => auth),
  );
  await withServer(app, async (base) => {
    const request = (
      path: string,
      token: string,
      body?: unknown,
      expected = user.id,
    ) =>
      fetch(`${base}/api/auth/${path}`, {
        method: "POST",
        headers: {
          cookie: `session=${token}`,
          "content-type": "application/json",
          "x-expected-user-id": expected,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    const newPassword = "another secure password";
    assert.equal(
      (
        await request(
          "password",
          login.token,
          { currentPassword: password, newPassword },
          randomUUID(),
        )
      ).status,
      409,
    );
    const incorrect = await request("password", login.token, {
      currentPassword: "wrong",
      newPassword,
    });
    assert.equal(incorrect.status, 401);
    assert.deepEqual(await incorrect.json(), {
      error: "Current password is incorrect",
      code: "INCORRECT_CURRENT_PASSWORD",
    });
    assert(await auth.currentSession(login.token));
    assert.equal(
      (
        await request("password", login.token, {
          currentPassword: password,
          newPassword: "short",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request("password", login.token, {
          currentPassword: password,
          newPassword,
        })
      ).status,
      204,
    );
    assert.equal(await auth.currentSession(login.token), null);
    const expired = await request("password", login.token, {
      currentPassword: password,
      newPassword,
    });
    assert.equal(expired.status, 401);
    assert.deepEqual(await expired.json(), { error: "Unauthorized" });
    assert.equal(await auth.login(user.email, password), null);
    const next = await auth.login(user.email, newPassword);
    assert(next);
    assert.equal((await request("logout-all", next.token)).status, 204);
    assert.equal(await auth.currentSession(next.token), null);
    const last = await auth.login(user.email, newPassword);
    assert(last);
    assert(
      await auth.resetPassword(user.email.toUpperCase(), "reset password here"),
    );
    assert.equal(await auth.currentSession(last.token), null);
    assert(await auth.login(user.email, "reset password here"));
    assert.equal(
      await auth.resetPassword("missing@example.com", "reset password here"),
      false,
    );
  });
});

test("admin guard rejects missing users and members and permits admins", async () => {
  const repository = new MockPostgresUserRepository();
  const auth = new AuthService(repository, secret);
  const data = {
    email: "user@example.com",
    password,
    displayName: "Ada",
    role: "member" as const,
    householdId: null,
  };
  await auth.createUser(data);
  const member = await auth.login(data.email, password);
  assert(member);
  const app = express();
  app.use(currentRequest);
  app.get("/guard", requireAdmin, (_request, response) =>
    response.sendStatus(204),
  );
  app.get("/protected", requireAuth(auth), requireAdmin, (_request, response) =>
    response.sendStatus(204),
  );
  await withServer(app, async (base) => {
    assert.equal((await fetch(`${base}/guard`)).status, 401);
    assert.equal((await fetch(`${base}/protected`)).status, 401);
    assert.equal(
      (
        await fetch(`${base}/protected`, {
          headers: { cookie: `session=${member.token}` },
        })
      ).status,
      403,
    );
    await auth.createUser({ ...data, role: "admin" });
    const admin = await auth.login(data.email, password);
    assert(admin);
    assert.equal(
      (
        await fetch(`${base}/protected`, {
          headers: { cookie: `session=${admin.token}` },
        })
      ).status,
      204,
    );
  });
});

@Controller("/api")
class GuardedController {
  @Get("/open")
  open() {
    return { ok: true };
  }

  @Get("/user")
  @Protected()
  user() {
    return { ok: true };
  }

  @Get("/admin")
  @Protected()
  @Admin()
  admin() {
    return { ok: true };
  }
}

@Controller("/api/all")
@Protected()
class ProtectedClassController {
  @Get()
  list() {
    return { ok: true };
  }

  @Get("/admin")
  @Admin()
  admin() {
    return { ok: true };
  }
}

test("@Protected and @Admin guard routes and whole controllers", async () => {
  const auth = new AuthService(new MockPostgresUserRepository(), secret);
  const data = {
    email: "user@example.com",
    password,
    displayName: "Ada",
    role: "member" as const,
    householdId: null,
  };
  await auth.createUser(data);
  const member = await auth.login(data.email, password);
  assert(member);
  const app = express();
  app.use(currentRequest);
  loadControllers(
    app,
    [new GuardedController(), new ProtectedClassController()],
    auth,
  );
  app.use(errorHandler);
  await withServer(app, async (base) => {
    const status = async (path: string, token?: string) =>
      (
        await fetch(`${base}${path}`, {
          headers: token ? { cookie: `session=${token}` } : {},
        })
      ).status;
    const paths = [
      "/api/open",
      "/api/user",
      "/api/admin",
      "/api/all",
      "/api/all/admin",
    ];
    assert.deepEqual(
      await Promise.all(paths.map((path) => status(path))),
      [200, 401, 401, 401, 401],
    );
    assert.deepEqual(
      await Promise.all(paths.map((path) => status(path, member.token))),
      [200, 200, 403, 200, 403],
    );
    await auth.createUser({ ...data, role: "admin" });
    const admin = await auth.login(data.email, password);
    assert(admin);
    assert.deepEqual(
      await Promise.all(paths.map((path) => status(path, admin.token))),
      [200, 200, 200, 200, 200],
    );
  });
});

test("login is blocked after repeated failures from one client", async () => {
  const repository = new MockPostgresUserRepository();
  const auth = new AuthService(repository, secret);
  await auth.createUser({
    email: "user@example.com",
    password,
    displayName: "Ada",
    role: "member",
    householdId: null,
  });
  const app = createApp(
    createTestContainer().singleton(Tokens.auth, () => auth),
  );
  const basic = (secretValue: string) =>
    `Basic ${Buffer.from(`user@example.com:${secretValue}`, "utf8").toString("base64")}`;
  await withServer(app, async (base) => {
    const login = (value: string) =>
      fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: { authorization: basic(value) },
      });
    for (let attempt = 0; attempt < 10; attempt++) {
      assert.equal((await login("wrong password")).status, 401);
    }
    const blocked = await login(password);
    assert.equal(blocked.status, 429);
    assert(Number(blocked.headers.get("retry-after")) > 0);
  });
});
