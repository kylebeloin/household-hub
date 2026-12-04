import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import { test } from "node:test";
import { Pool } from "pg";
import { createApp } from "../src/app";
import { Tokens } from "../src/container";
import { MockDatabase } from "../src/db/Database.mock";
import { HealthRepository } from "../src/repositories/health";
import { MockHealthRepository } from "../src/repositories/health/HealthRepository.mock";
import { HealthService } from "../src/services/health";
import { createTestContainer } from "./test-container";

test("health service checks the database", async () => {
  const repository = new MockHealthRepository();
  const service = new HealthService(repository);
  assert.deepEqual(await service.check(), { status: "ok", database: "ok" });
  assert.equal(repository.calls, 1);
});

test("health service masks database errors", async () => {
  const service = new HealthService(
    new MockHealthRepository(new Error("secret connection details")),
  );
  assert.deepEqual(await service.check(), {
    status: "error",
    database: "error",
  });
});

test("PostgreSQL health repository executes a connection probe", async (t) => {
  const calls: unknown[] = [];
  const database = new MockDatabase({
    query: (async (query: unknown) => {
      calls.push(query);
    }) as never,
  });
  t.after(() => database.restore());
  const repository = new HealthRepository();
  await repository.checkConnection();
  assert.deepEqual(calls, [{ text: "SELECT 1", query_timeout: 3000 }]);
});

test("stalled PostgreSQL query returns a bounded, sanitized 503", async () => {
  let receivedQuery = false;
  const database = createServer((socket) => {
    let startup = Buffer.alloc(0);
    let ready = false;
    socket.on("error", () => {});
    socket.on("data", (chunk) => {
      if (ready) {
        receivedQuery = true;
        return;
      }
      startup = Buffer.concat([startup, Buffer.from(chunk)]);
      if (startup.length < 4 || startup.length < startup.readInt32BE(0)) return;
      ready = true;
      socket.write(
        Buffer.from([
          0x52,
          0,
          0,
          0,
          8,
          0,
          0,
          0,
          0, // AuthenticationOk
          0x5a,
          0,
          0,
          0,
          5,
          0x49, // ReadyForQuery
        ]),
      );
    });
  });
  database.listen(0, "127.0.0.1");
  await once(database, "listening");
  const address = database.address();
  assert(address && typeof address !== "string");
  const pool = new Pool({
    host: "127.0.0.1",
    port: address.port,
    user: "test",
    database: "test",
    connectionTimeoutMillis: 1000,
  });
  const databaseMock = new MockDatabase(pool);
  const app = createApp(createTestContainer());
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  try {
    const appAddress = app.address();
    assert(appAddress && typeof appAddress !== "string");
    const response = await fetch(
      `http://127.0.0.1:${appAddress.port}/api/health`,
      {
        signal: AbortSignal.timeout(6000),
      },
    );
    assert(receivedQuery);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      status: "error",
      database: "error",
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      app.close((error) => (error ? reject(error) : resolve())),
    );
    await databaseMock.restore();
    await pool.end();
    await new Promise<void>((resolve, reject) =>
      database.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

for (const failing of [false, true]) {
  test(`GET /api/health returns ${failing ? "503 without error details" : "200"}`, async () => {
    const app = createApp(
      createTestContainer().singleton(
        Tokens.healthRepository,
        () =>
          new MockHealthRepository(
            failing ? new Error("secret connection details") : undefined,
          ),
      ),
    );
    app.listen(0, "127.0.0.1");
    await once(app, "listening");
    try {
      const address = app.address();
      assert(address && typeof address !== "string");
      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/health`,
      );
      assert.equal(response.status, failing ? 503 : 200);
      assert.match(
        response.headers.get("content-type") ?? "",
        /application\/json/,
      );
      const text = await response.text();
      assert(!text.includes("secret"));
      assert.deepEqual(
        JSON.parse(text),
        failing
          ? { status: "error", database: "error" }
          : { status: "ok", database: "ok" },
      );
    } finally {
      await new Promise<void>((resolve, reject) =>
        app.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
}
