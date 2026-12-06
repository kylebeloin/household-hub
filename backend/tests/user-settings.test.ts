import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { Pool } from "pg";
import { createApp } from "../src/app";
import { MockDatabase } from "../src/db/Database.mock";
import { migrate } from "../src/db/migrate";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import { userSettingsUpdateSchema } from "../src/services/user-settings";
import { createTestContainer } from "./test-container";

const connectionString = process.env.DATABASE_URL;
const password = "correct horse battery";

test("settings validation accepts nullable preferences and validates formats", () => {
  assert.deepEqual(
    userSettingsUpdateSchema.parse({ color: "#AbC123", timezone: " UTC " }),
    {
      color: "#abc123",
      timezone: "UTC",
    },
  );
  assert(
    userSettingsUpdateSchema.safeParse({ color: null, timezone: null })
      .success,
  );
  for (const body of [
    {},
    { color: "#abc" },
    { color: "#abcdef00" },
    { color: "red" },
    { timezone: "" },
    { timezone: "Invalid/Zone" },
    { timezone: "+01:00" },
    { timezone: "-0530" },
    { timezone: "a".repeat(256) },
    { avatarUrl: null },
    { userId: randomUUID() },
  ]) {
    assert(!userSettingsUpdateSchema.safeParse(body).success);
  }
});

test(
  "settings endpoints isolate users, persist partial updates and cascade on deletion",
  { skip: !connectionString },
  async () => {
    const schema = `settings_${randomUUID().replaceAll("-", "")}`;
    const admin = new Pool({ connectionString });
    const pool = new Pool({
      connectionString,
      options: `-c search_path=${schema}`,
    });
    let database: MockDatabase | undefined;
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      await migrate(pool);
      database = new MockDatabase(pool);
      const auth = new AuthService(
        new PostgresUserRepository(),
        "test-secret-with-at-least-32-characters",
      );
      const owner = await auth.createUser({
        email: "owner@example.com",
        password,
        displayName: "Owner",
        role: "admin",
        householdId: null,
      });
      const other = await auth.createUser({
        email: "other@example.com",
        password,
        displayName: "Other",
        role: "member",
        householdId: null,
      });
      const ownerLogin = await auth.login(owner.email, password);
      const otherLogin = await auth.login(other.email, password);
      assert(ownerLogin && otherLogin);
      const app = createApp(createTestContainer());
      app.listen(0, "127.0.0.1");
      await once(app, "listening");
      try {
        const address = app.address();
        assert(address && typeof address !== "string");
        const base = `http://127.0.0.1:${address.port}`;
        const request = (
          path: string,
          token?: string,
          method = "GET",
          body?: unknown,
          expectedUserId?: string,
        ) =>
          fetch(base + path, {
            method,
            headers: {
              ...(token ? { cookie: `session=${token}` } : {}),
              ...(expectedUserId === undefined
                ? {}
                : { "x-expected-user-id": expectedUserId }),
              "content-type": "application/json",
            },
            body: body === undefined ? undefined : JSON.stringify(body),
          });
        const path = "/api/me/settings";
        const defaults = {
          color: null,
          avatarUrl: null,
          timezone: null,
        };
        const readSettings = async (token: string) =>
          (
            (await (await request("/api/auth/me", token)).json()) as {
              settings: unknown;
            }
          ).settings;
        assert.equal((await request("/api/auth/me")).status, 401);
        assert.equal((await request(path)).status, 405);
        assert.equal(
          (await request(path, undefined, "PATCH", { color: "#abcdef" }))
            .status,
          401,
        );
        assert.deepEqual(await readSettings(ownerLogin.token), defaults);
        assert.deepEqual(await readSettings(otherLogin.token), defaults);
        for (const body of [
          {},
          { color: "red" },
          { timezone: "+01:00" },
          { avatarUrl: "x" },
          { userId: other.id },
        ]) {
          assert.equal(
            (await request(path, ownerLogin.token, "PATCH", body)).status,
            400,
          );
        }
        const patch = (token: string, body: unknown) =>
          request(path, token, "PATCH", body);
        let response = await patch(ownerLogin.token, {
          color: "#AaBbCc",
          timezone: " Europe/Paris ",
        });
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          ...defaults,
          color: "#aabbcc",
          timezone: "Europe/Paris",
        });
        response = await patch(ownerLogin.token, { color: null });
        assert.deepEqual(await response.json(), {
          ...defaults,
          timezone: "Europe/Paris",
        });
        response = await patch(ownerLogin.token, { color: "#123456" });
        assert.deepEqual(await response.json(), {
          ...defaults,
          color: "#123456",
          timezone: "Europe/Paris",
        });
        response = await patch(ownerLogin.token, { timezone: null });
        assert.deepEqual(await response.json(), {
          ...defaults,
          color: "#123456",
        });
        assert.deepEqual(await readSettings(otherLogin.token), defaults);
        await patch(otherLogin.token, { color: "#abcdef", timezone: "UTC" });
        const beforeMismatch = await pool.query(
          "SELECT user_id, color, timezone, updated_at FROM user_settings ORDER BY user_id",
        );
        const mismatch = await request(
          path,
          otherLogin.token,
          "PATCH",
          { color: "#ffffff", timezone: null },
          owner.id,
        );
        assert.equal(mismatch.status, 409);
        assert.deepEqual(await mismatch.json(), {
          error: "User changed",
          code: "USER_CONTEXT_CHANGED",
        });
        for (const invalid of ["invalid", ""]) {
          assert.equal(
            (
              await request(
                path,
                otherLogin.token,
                "PATCH",
                { color: "#ffffff" },
                invalid,
              )
            ).status,
            400,
          );
        }
        assert.deepEqual(
          (
            await pool.query(
              "SELECT user_id, color, timezone, updated_at FROM user_settings ORDER BY user_id",
            )
          ).rows,
          beforeMismatch.rows,
        );
        assert.equal(
          (
            await request(
              path,
              otherLogin.token,
              "PATCH",
              { color: "#abcdef" },
              other.id.toUpperCase(),
            )
          ).status,
          200,
        );
        const householdId = randomUUID();
        await pool.query(
          "INSERT INTO households (id, name, timezone) VALUES ($1, 'Home', 'Europe/London')",
          [householdId],
        );
        await pool.query(
          "UPDATE users SET household_id = $1 WHERE id = ANY($2::uuid[])",
          [householdId, [owner.id, other.id]],
        );
        const members = (await (
          await request("/api/household/members", ownerLogin.token)
        ).json()) as {
          id: string;
          settings: { color: string | null; timezone: string | null };
        }[];
        assert.deepEqual(
          members.find((member) => member.id === owner.id)?.settings,
          { ...defaults, color: "#123456" },
        );
        assert.deepEqual(
          members.find((member) => member.id === other.id)?.settings,
          { ...defaults, color: "#abcdef", timezone: "UTC" },
        );
        await pool.query("DELETE FROM households WHERE id = $1", [householdId]);
        assert.deepEqual(await readSettings(otherLogin.token), {
          ...defaults,
          color: "#abcdef",
          timezone: "UTC",
        });

        for (const sql of [
          "UPDATE user_settings SET color = '#ABCDEF' WHERE user_id = $1",
          "UPDATE user_settings SET color = '#abc' WHERE user_id = $1",
          "UPDATE user_settings SET timezone = '' WHERE user_id = $1",
          "UPDATE user_settings SET timezone = ' UTC ' WHERE user_id = $1",
          "UPDATE user_settings SET avatar_blob_key = 'key' WHERE user_id = $1",
          "UPDATE user_settings SET avatar_content_type = 'image/png' WHERE user_id = $1",
        ])
          await assert.rejects(pool.query(sql, [owner.id]));
        await assert.rejects(
          pool.query("INSERT INTO user_settings (user_id) VALUES ($1)", [
            randomUUID(),
          ]),
        );
        await pool.query(
          "UPDATE user_settings SET avatar_blob_key = 'key', avatar_content_type = 'image/png' WHERE user_id = $1",
          [owner.id],
        );
        assert.deepEqual(
          (
            (await (
              await request("/api/auth/me", ownerLogin.token)
            ).json()) as {
              settings: { avatarUrl: unknown };
            }
          ).settings.avatarUrl,
          null,
        );
        await pool.query("DELETE FROM users WHERE id = $1", [owner.id]);
        assert.equal(
          (
            await pool.query(
              "SELECT user_id FROM user_settings WHERE user_id = $1",
              [owner.id],
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (await request("/api/auth/me", ownerLogin.token)).status,
          401,
        );
        assert.deepEqual(await readSettings(otherLogin.token), {
          ...defaults,
          color: "#abcdef",
          timezone: "UTC",
        });
      } finally {
        await new Promise<void>((resolve, reject) =>
          app.close((error) => (error ? reject(error) : resolve())),
        );
      }
    } finally {
      await database?.restore();
      await pool.end();
      try {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await admin.end();
      }
    }
  },
);
