import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createApp } from "../src/app";
import { migrate } from "../src/db/migrate";
import { PostgresJobRepository } from "../src/repositories/job";
import { PostgresUserRepository } from "../src/repositories/user";
import { AuthService } from "../src/services/auth";
import { createTestContainer } from "./testContainer";
import { connectionString, withTestSchema } from "./testDatabase";
import { withServer } from "./testServer";

const password = "correct horse battery staple";

test(
  "the jobs dashboard is admin-only, lists jobs without payloads and retries failed jobs",
  { skip: !connectionString },
  () =>
    withTestSchema("job_dashboard", async (pool) => {
      await migrate(pool);
      const auth = new AuthService(
        new PostgresUserRepository(),
        "test-secret-with-at-least-32-characters",
      );
      const admin = await auth.createUser({
        email: "admin@example.com",
        password,
        displayName: "Admin",
        role: "admin",
        householdId: null,
      });
      const member = await auth.createUser({
        email: "member@example.com",
        password,
        displayName: "Member",
        role: "member",
        householdId: null,
      });
      const adminLogin = await auth.login(admin.email, password);
      const memberLogin = await auth.login(member.email, password);
      assert(adminLogin && memberLogin);

      const queue = new PostgresJobRepository();
      await queue.enqueue({ kind: "done", payload: { secret: "hidden" } });
      await queue.enqueue({ kind: "broken" });
      await queue.enqueue({ kind: "waiting" });
      await pool.query(
        "UPDATE jobs SET run_at = now() + interval '1 hour' WHERE kind = 'waiting'",
      );
      for (const claimed of await queue.claim("worker", 10, 60_000)) {
        if (claimed.kind === "done") await queue.complete(claimed.id, "worker");
        else await queue.fail(claimed.id, "worker", "boom", null);
      }
      const { rows } = await pool.query<{ id: string }>(
        "SELECT id FROM jobs WHERE kind = 'broken'",
      );
      const failedId = rows[0].id;

      await withServer(createApp(createTestContainer()), async (base) => {
        const call = (path: string, token?: string, method = "GET") =>
          fetch(`${base}/api/jobs${path}`, {
            method,
            headers: token ? { cookie: `session=${token}` } : {},
          });
        const asAdmin = (path: string, method?: string) =>
          call(path, adminLogin.token, method);

        assert.equal((await call("/summary")).status, 401);
        assert.equal((await call("/summary", memberLogin.token)).status, 403);
        assert.equal((await call("", memberLogin.token)).status, 403);
        assert.equal(
          (await call(`/${failedId}/retry`, memberLogin.token, "POST")).status,
          403,
        );

        const summary = await asAdmin("/summary");
        assert.equal(summary.status, 200);
        assert.deepEqual(await summary.json(), {
          queued: 1,
          running: 0,
          completed: 1,
          failed: 1,
        });

        const all = await asAdmin("");
        assert.equal(all.status, 200);
        const records = (await all.json()) as Record<string, unknown>[];
        assert.equal(records.length, 3);
        assert(records.every((record) => !("payload" in record)));

        const failed = await asAdmin("?status=failed");
        const [record] = (await failed.json()) as Record<string, unknown>[];
        assert.equal(record.id, failedId);
        assert.equal(record.status, "failed");
        assert.equal(record.lastError, "boom");
        assert.equal(
          ((await (await asAdmin("?limit=1")).json()) as []).length,
          1,
        );

        for (const query of ["?status=bogus", "?limit=0", "?limit=201"]) {
          assert.equal((await asAdmin(query)).status, 400, query);
        }

        const retried = await asAdmin(`/${failedId}/retry`, "POST");
        assert.equal(retried.status, 200);
        const requeued = (await retried.json()) as Record<string, unknown>;
        assert.equal(requeued.id, failedId);
        assert.equal(requeued.status, "queued");
        assert.equal(requeued.attempts, 0);
        assert.equal(requeued.failedAt, null);
        assert.equal(requeued.lastError, "boom", "kept for context");
        assert.equal((await asAdmin(`/${failedId}/retry`, "POST")).status, 409);
        assert.equal(
          (await asAdmin(`/${randomUUID()}/retry`, "POST")).status,
          404,
        );
        assert.equal((await asAdmin("/not-a-uuid/retry", "POST")).status, 400);
      });
    }),
);
