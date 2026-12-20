import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import type { PoolClient } from "pg";
import { createApp } from "../src/app";
import { Tokens } from "../src/container";
import { instrumentQueries, querySummary } from "../src/db/instrumentQueries";
import { exceptionFields, Logger, LogScope } from "../src/logging";
import { MockLogger } from "../src/logging/Logger.mock";
import { currentRequest, errorHandler, requestLog } from "../src/middleware";
import { MockPostgresUserRepository } from "../src/repositories/user/PostgresUserRepository.mock";
import { AuthService } from "../src/services/auth";
import { createTestContainer } from "./testContainer";
import { withServer } from "./testServer";

test("logger filters by level and writes one JSON object per line", () => {
  const lines: string[] = [];
  const logger = new Logger({
    level: "info",
    format: "json",
    base: { "service.name": "api" },
    write: (line) => lines.push(line),
    now: () => new Date("2026-01-02T03:04:05.000Z"),
  });
  logger.debug("hidden");
  logger.child({ "app.user.id": "u1" }).warn("shown", { count: 2 });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /\n$/);
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp: "2026-01-02T03:04:05.000Z",
    level: "warn",
    severity_number: 13,
    "event.name": "shown",
    "service.name": "api",
    "app.user.id": "u1",
    count: 2,
  });
});

test("logger redacts secrets, credentials in URLs and oversized values", () => {
  const logger = new MockLogger();
  logger.info("event", {
    password: "hunter2",
    "http.request.header.cookie": "session=abc",
    nested: { apiKey: "k", ok: "postgres://admin:pw@db/app" },
    long: "x".repeat(5000),
    list: Array.from({ length: 100 }, (_, index) => index),
    skipped: undefined,
  });
  const [entry] = logger.entries;
  assert.equal(entry.password, "[redacted]");
  assert.equal(entry["http.request.header.cookie"], "[redacted]");
  assert.deepEqual(entry.nested, {
    apiKey: "[redacted]",
    ok: "postgres://[redacted]@db/app",
  });
  assert((entry.long as string).length < 2100);
  assert.equal((entry.list as unknown[]).length, 50);
  assert(!("skipped" in entry));
  assert(!logger.output.includes("hunter2"));
});

test("events inside a LogScope carry its correlation", () => {
  const logger = new MockLogger();
  LogScope.run({ "request.id": "req-12345" }, () => logger.info("inside"));
  logger.info("outside");
  assert.equal(logger.find("inside")[0]["request.id"], "req-12345");
  assert(!("request.id" in logger.find("outside")[0]));
});

test("exception fields keep the code but not PostgreSQL detail", () => {
  const error = Object.assign(new Error("duplicate key"), {
    code: "23505",
    detail: "Key (email)=(alex@household.test) already exists.",
  });
  const fields = exceptionFields(error);
  assert.equal(fields["exception.type"], "Error");
  assert.equal(fields["error.code"], "23505");
  assert(!JSON.stringify(fields).includes("alex@"));
});

test("each request writes one canonical event and returns its ID", async () => {
  const logger = new MockLogger();
  const app = createApp(
    createTestContainer().singleton(Tokens.logger, () => logger),
  );
  await withServer(app, async (base) => {
    const response = await fetch(`${base}/api/nowhere/123`);
    assert.equal(response.status, 404);
    const requestId = response.headers.get("x-request-id");
    assert.match(requestId ?? "", /^[0-9a-f-]{36}$/);
    await waitFor(() => logger.find("http.request").length === 1);
    const [entry] = logger.find("http.request");
    assert.equal(entry.level, "info");
    assert.equal(entry["request.id"], requestId);
    assert.equal(entry["http.request.method"], "GET");
    assert.equal(entry["url.path"], "/api/nowhere/123");
    assert.equal(entry["http.response.status_code"], 404);
    assert.equal(entry["error.type"], "HttpNotFound");
    assert.equal(typeof entry.duration_ms, "number");
  });
});

test("a failing request logs the route template and stack but not the password", async () => {
  const logger = new MockLogger();
  const repository = new MockPostgresUserRepository();
  repository.findByEmail = () =>
    Promise.reject(new Error("connect failed: postgres://app:s3cret@db/app"));
  const app = createApp(
    createTestContainer()
      .singleton(Tokens.logger, () => logger)
      .singleton(Tokens.userRepository, () => repository),
  );
  await withServer(app, async (base) => {
    const response = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from("alex@household.test:correct horse battery").toString("base64")}`,
        cookie: "session=abc",
      },
    });
    assert.equal(response.status, 500);
    assert(!(await response.text()).includes("connect failed"));
    await waitFor(() => logger.find("http.request").length === 1);
  });
  const [entry] = logger.find("http.request");
  assert.equal(entry.level, "error");
  assert.equal(entry["http.route"], "/api/auth/login");
  assert.equal(entry["exception.type"], "Error");
  assert.match(String(entry["exception.stacktrace"]), /logging\.test/);
  for (const secret of [
    "correct horse",
    Buffer.from("alex@household.test:").toString("base64").slice(0, 16),
    "s3cret",
    "session=abc",
    "alex@",
  ]) {
    assert(!logger.output.includes(secret), `log output contains ${secret}`);
  }
});

test("an upstream request ID is trusted only behind a proxy", async () => {
  for (const trustProxy of [0, 1]) {
    const app = express();
    app.set("trust proxy", trustProxy);
    app.use(currentRequest);
    app.get("/", (_request, response) => {
      response.end();
    });
    await withServer(app, async (base) => {
      const ids = await Promise.all(
        ["upstream-id-1234", "bad id!"].map(async (id) => {
          const response = await fetch(base, {
            headers: { "x-request-id": id },
          });
          return response.headers.get("x-request-id");
        }),
      );
      assert.equal(ids[0] === "upstream-id-1234", trustProxy === 1);
      assert.notEqual(ids[1], "bad id!");
    });
  }
});

test("errors from standalone apps reach the request event", async () => {
  const logger = new MockLogger();
  const app = express();
  app.use(currentRequest);
  app.use(requestLog(logger));
  app.get("/boom/:id", () => {
    throw new TypeError("unexpected");
  });
  app.use(errorHandler);
  await withServer(app, async (base) => {
    assert.equal((await fetch(`${base}/boom/7`)).status, 500);
    await waitFor(() => logger.find("http.request").length === 1);
  });
  const [entry] = logger.find("http.request");
  assert.equal(entry["http.route"], "/boom/:id");
  assert.equal(entry["error.type"], "TypeError");
  assert.equal(entry["exception.message"], "unexpected");
});

test("instrumented queries are timed into the scope and slow ones warn", async () => {
  const logger = new MockLogger();
  const client = {
    query: (...args: unknown[]) => {
      const callback = args.at(-1);
      if (typeof callback === "function") {
        setTimeout(() => (callback as (e: null, r: object) => void)(null, {}));
        return undefined;
      }
      return new Promise((resolve) => setTimeout(() => resolve({}), 5));
    },
  } as unknown as PoolClient;
  instrumentQueries(client, logger, 0);
  const annotations = await LogScope.run(
    { "request.id": "req-12345" },
    async (scope) => {
      await client.query("SELECT * FROM users WHERE id = $1", ["u1"]);
      await new Promise<void>((resolve) => {
        void client.query("UPDATE todos SET done = true", [], () => resolve());
      });
      return scope.annotations;
    },
  );
  assert.equal(annotations["db.query.count"], 2);
  const slow = logger.find("db.query.slow");
  assert.deepEqual(
    slow.map((entry) => [entry["db.query.summary"], entry["request.id"]]),
    [
      ["SELECT users", "req-12345"],
      ["UPDATE todos", "req-12345"],
    ],
  );
  assert(!logger.output.includes("u1"));
  assert.equal(
    querySummary("INSERT INTO jobs (kind) VALUES ($1)"),
    "INSERT jobs",
  );
});

async function waitFor(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !condition(); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert(condition(), "condition not met in time");
}

test("security events annotate the request event without credentials", async () => {
  const email = "ada@household.test";
  const password = "correct horse battery";
  const auth = new AuthService(
    new MockPostgresUserRepository(),
    "test-secret-with-at-least-32-characters",
  );
  const member = await auth.createUser({
    email,
    password,
    displayName: "Ada",
    role: "member",
    householdId: null,
  });
  const container = createTestContainer().singleton(Tokens.auth, () => auth);
  const logger = container.resolve(Tokens.logger) as MockLogger;
  await withServer(createApp(container), async (base) => {
    const login = (secret: string) =>
      fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: {
          authorization: `Basic ${Buffer.from(`${email}:${secret}`).toString("base64")}`,
        },
      });
    const session = (await login(password)).headers
      .get("set-cookie")
      ?.split(";")[0];
    assert(session);
    const forbidden = await fetch(`${base}/api/jobs`, {
      headers: { cookie: session },
    });
    assert.equal(forbidden.status, 403);
    await fetch(`${base}/api/auth/me`, {
      headers: { cookie: session.replace("=", "=e30") },
    });
    for (let attempt = 0; attempt < 11; attempt++) {
      await login("wrong password");
    }
  });
  const security = logger
    .find("http.request")
    .filter((entry) => entry["event.category"] === "security");
  const seen = security.map((entry) => [
    entry["security.event"],
    entry.level,
    entry["security.reason"],
  ]);
  assert.deepEqual(seen.slice(0, 4), [
    ["authn_login_success", "info", undefined],
    ["authz_fail", "warn", undefined],
    ["session_invalid", "warn", "bad_signature"],
    ["authn_login_fail", "warn", "bad_password"],
  ]);
  assert.equal(security[0]["app.user.id"], member.id);
  assert.deepEqual(seen.at(-2), [
    "authn_login_fail_max",
    "warn",
    "bad_password",
  ]);
  assert.deepEqual(seen.at(-1)?.slice(0, 2), ["authn_login_lock", "warn"]);
  assert.equal(security.at(-1)?.["http.response.status_code"], 429);
  assert(!logger.output.includes(email), "never logs the email address");
  assert(!logger.output.includes("wrong password"));
  assert(!logger.output.includes(password));
});

test("client logs are validated, rate limited and attributed without PII", async () => {
  const logger = new MockLogger();
  const auth = new AuthService(
    new MockPostgresUserRepository(),
    "test-secret-with-at-least-32-characters",
  );
  const user = await auth.createUser({
    email: "web@household.test",
    password: "correct horse battery",
    displayName: "Web",
    role: "member",
    householdId: null,
  });
  const login = await auth.login("web@household.test", "correct horse battery");
  assert(login);
  const app = createApp(
    createTestContainer()
      .singleton(Tokens.auth, () => auth)
      .singleton(Tokens.logger, () => logger),
  );
  const payload = {
    entries: [
      {
        level: "error",
        event: "ui.render_failed",
        timestamp: new Date().toISOString(),
        count: 2,
        fields: {
          "error.type": "TypeError",
          "error.message":
            "Contact web@household.test at https://example.test/a?token=secret password=private",
          "client.reference": "req-1234",
          source: "spoofed",
          "app.user.id": "spoofed-user",
          password: "must-not-be-logged",
          email: "web@household.test",
        },
      },
    ],
  };
  await withServer(app, async (base) => {
    const response = await fetch(`${base}/api/client-logs`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `session=${login.token}`,
      },
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, 204);
    const logged = logger.find("ui.render_failed").at(-1);
    assert.equal(logged?.source, "web");
    assert.equal(logged?.["app.user.id"], user.id);
    assert.equal(logged?.["client.count"], 2);
    assert.equal(logged?.password, undefined);
    assert.equal(logged?.email, undefined);
    assert(!logger.output.includes("web@household.test"));
    assert(!logger.output.includes("must-not-be-logged"));
    assert(!logger.output.includes("password=private"));

    const invalid = await fetch(`${base}/api/client-logs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ entries: Array(21).fill(payload.entries[0]) }),
    });
    assert.equal(invalid.status, 400);

    for (let attempt = 0; attempt < 28; attempt++) {
      const accepted = await fetch(`${base}/api/client-logs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      assert.equal(accepted.status, 204);
    }

    const blocked = await fetch(`${base}/api/client-logs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    assert.equal(blocked.status, 429);
    const retryAfter = blocked.headers.get("retry-after");
    assert.match(retryAfter ?? "", /^[1-9]\d*$/);
    const requestId = blocked.headers.get("x-request-id");
    assert(requestId);
    const blockedLogs = () =>
      logger.entries.filter((entry) => entry["request.id"] === requestId);
    await waitFor(() => blockedLogs().length > 0);
    const entries = blockedLogs();
    assert.equal(entries.length, 1);
    const [entry] = entries;
    assert.equal(entry["event.name"], "http.request");
    assert.equal(entry["http.route"], "/api/client-logs");
    assert.equal(entry["http.response.status_code"], 429);
    assert.equal(entry.level, "warn");
    assert.equal(entry["client_log.outcome"], "rate_limited");
    assert.equal(entry["client_log.retry_after_s"], Number(retryAfter));
  });
});
