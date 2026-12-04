import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { createApp, requireAdmin, requireAuth } from "../src/app";
import { readConfig } from "../src/config";
import type { IUser, IUserCredentials } from "../src/models/user";
import type { ICreateUser, IUserRepository } from "../src/repositories/user-repository";
import { AuthService } from "../src/services/auth-service";

const secret = "test-secret-with-at-least-32-characters";
const password = "correct horse 🔑 battery";

class MemoryUsers implements IUserRepository {
  credentials: IUserCredentials | null = null;
  lookups = 0;

  async create(input: ICreateUser): Promise<IUser> {
    const user: IUser = {
      id: input.id, householdId: input.householdId, email: input.email,
      displayName: input.displayName, role: input.role, createdAt: new Date().toISOString(),
    };
    this.credentials = { user, passwordHash: input.passwordHash };
    return user;
  }
  async findByEmail(email: string): Promise<IUserCredentials | null> {
    return this.credentials?.user.email === email ? this.credentials : null;
  }
  async findById(id: string): Promise<IUser | null> {
    this.lookups++;
    return this.credentials?.user.id === id ? this.credentials.user : null;
  }
}

function signed(payload: string): string {
  const body = Buffer.from(payload).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

test("configuration requires a secret and validates settings", () => {
  assert.throws(() => readConfig({ DATABASE_URL: "postgres://db" }), /SESSION_SECRET/);
  assert.throws(() => readConfig({ DATABASE_URL: "postgres://db", SESSION_SECRET: secret, COOKIE_SECURE: "yes" }), /COOKIE_SECURE/);
  assert.equal(readConfig({ DATABASE_URL: "postgres://db", SESSION_SECRET: secret }).cookieSecure, false);
});

test("auth creates public users, hashes passwords and validates signed sessions before lookup", async () => {
  const repository = new MemoryUsers();
  const auth = new AuthService(repository, secret);
  const user = await auth.createUser({ email: "  User@Example.com ", password, displayName: "Ada", role: "admin", householdId: null });
  assert.equal(user.email, "user@example.com");
  assert(!("passwordHash" in user));
  assert.notEqual(repository.credentials?.passwordHash, password);
  assert.equal(await auth.login("missing@example.com", password), null);
  assert.equal(await auth.login(user.email, "wrong password"), null);
  const login = await auth.login(user.email, password);
  assert(login);
  assert.deepEqual(await auth.currentUser(login.token), user);
  repository.lookups = 0;
  const bad = [
    "", "a.b", `${login.token}x`, `${login.token.slice(0, -1)}!`,
    signed("not json"), signed(JSON.stringify({ id: user.id, exp: 1 })),
    signed(JSON.stringify({ id: "invalid", exp: Math.floor(Date.now() / 1000) + 60 })),
    signed(JSON.stringify({ id: randomUUID(), exp: "tomorrow" })),
  ];
  for (const token of bad) assert.equal(await auth.currentUser(token), null);
  assert.equal(repository.lookups, 0);
});

test("auth HTTP contract, UTF-8 credentials, cookie security, and generic errors", async () => {
  const repository = new MemoryUsers();
  const auth = new AuthService(repository, secret);
  const user = await auth.createUser({ email: "user@example.com", password, displayName: "Ada", role: "member", householdId: null });
  const app = createApp({ async check() { return { status: "ok", database: "ok" }; } }, auth, true);
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  try {
    const address = app.address();
    assert(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    const get = () => fetch(`${base}/api/auth/me`);
    assert.equal((await get()).status, 401);
    for (const value of ["Basic !!!", "Basic /w==", `Basic ${Buffer.from(`user@example.com:bad`).toString("base64")}`]) {
      const response = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { authorization: value } });
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { error: "Unauthorized" });
    }
    const response = await fetch(`${base}/api/auth/login?query=1`, {
      method: "POST",
      headers: { origin: "http://localhost:5173", authorization: `Basic ${Buffer.from(`user@example.com:${password}`, "utf8").toString("base64")}` },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), user);
    const cookie = response.headers.get("set-cookie");
    assert(cookie);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Secure/);
    const session = cookie.split(";")[0];
    const current = await fetch(`${base}/api/auth/me`, { headers: { cookie: session } });
    assert.deepEqual(await current.json(), user);
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { cookie: "session=%broken" } })).status, 401);
    assert.equal((await fetch(`${base}/api/auth/me`, { method: "POST" })).status, 405);
    const logout = await fetch(`${base}/api/auth/logout`, { method: "POST", headers: { cookie: session } });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie") ?? "", /Expires=Thu, 01 Jan 1970/);
    assert.equal((await get()).status, 401);
  } finally {
    await new Promise<void>((resolve, reject) => app.close((error) => error ? reject(error) : resolve()));
  }
});

test("admin guard rejects missing users and members and permits admins", async () => {
  const repository = new MemoryUsers();
  const auth = new AuthService(repository, secret);
  const data = { email: "user@example.com", password, displayName: "Ada", role: "member" as const, householdId: null };
  await auth.createUser(data);
  const member = await auth.login(data.email, password);
  assert(member);
  const app = express();
  app.get("/guard", requireAdmin, (_request, response) => response.sendStatus(204));
  app.get("/protected", requireAuth(auth), requireAdmin, (_request, response) => response.sendStatus(204));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    assert(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    assert.equal((await fetch(`${base}/guard`)).status, 401);
    assert.equal((await fetch(`${base}/protected`)).status, 401);
    assert.equal((await fetch(`${base}/protected`, { headers: { cookie: `session=${member.token}` } })).status, 403);
    await auth.createUser({ ...data, role: "admin" });
    const admin = await auth.login(data.email, password);
    assert(admin);
    assert.equal((await fetch(`${base}/protected`, { headers: { cookie: `session=${admin.token}` } })).status, 204);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
