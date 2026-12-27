import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { z } from "zod";
import { migrate } from "../src/db/migrate";
import { LogScope } from "../src/logging";
import { MockLogger } from "../src/logging/Logger.mock";
import type { IJob, INewJob } from "../src/models/job";
import { PostgresJobRepository } from "../src/repositories/job";
import {
  JobRunner,
  JobScheduler,
  JobWorker,
  PermanentJobError,
  PruneJobsHandler,
  retryDelayMs,
  type IJobHandler,
} from "../src/services/job";
import { connectionString, withTestSchema } from "./testDatabase";

const options = {
  workerId: "worker-a",
  batchSize: 10,
  handlerTimeoutMs: 50,
  lockTimeoutMs: 100,
};

class FakeQueue {
  completed: string[] = [];
  failed: { id: string; error: string; retryAt: Date | null }[] = [];

  constructor(private jobs: IJob[]) {}

  async claim(): Promise<IJob[]> {
    const jobs = this.jobs;
    this.jobs = [];
    return jobs;
  }

  async complete(id: string): Promise<boolean> {
    this.completed.push(id);
    return true;
  }

  async fail(
    id: string,
    _workerId: string,
    error: string,
    retryAt: Date | null,
  ): Promise<boolean> {
    this.failed.push({ id, error, retryAt });
    return true;
  }
}

function job(overrides: Partial<IJob> = {}): IJob {
  return {
    id: "job",
    kind: "echo",
    payload: { value: 1 },
    attempts: 1,
    maxAttempts: 3,
    ...overrides,
  };
}

function handler(
  run: IJobHandler<{ value: number }>["run"],
): IJobHandler<{ value: number }> {
  return { kind: "echo", payload: z.object({ value: z.number() }), run };
}

test("retry delay doubles from a minute and stops at an hour", () => {
  assert.equal(retryDelayMs(1), 60_000);
  assert.equal(retryDelayMs(2), 120_000);
  assert.equal(retryDelayMs(7), 3_600_000);
  assert.equal(retryDelayMs(20), 3_600_000);
});

test("job runner rejects duplicate kinds and a lock shorter than the handler timeout", () => {
  const queue = new FakeQueue([]);
  const echo = handler(async () => {});
  assert.throws(() => new JobRunner(queue, [echo, echo], options));
  assert.throws(
    () => new JobRunner(queue, [echo], { ...options, lockTimeoutMs: 50 }),
  );
});

test("job runner completes, retries and fails jobs", async () => {
  const seen: unknown[] = [];
  const logger = new MockLogger();
  const queue = new FakeQueue([
    job({ id: "ok", correlationId: "req-12345678" }),
    job({ id: "retry", payload: { value: 2 } }),
    job({ id: "last", payload: { value: 2 }, attempts: 3 }),
    job({ id: "permanent", payload: { value: 3 } }),
    job({ id: "unknown", kind: "missing" }),
    job({ id: "invalid", payload: { value: "x" } }),
    job({ id: "abandoned", attempts: 4 }),
    job({ id: "slow", payload: { value: 4 } }),
  ]);
  const runner = new JobRunner(
    queue,
    [
      handler(async (payload) => {
        seen.push(payload);
        if (payload.value === 2) throw new Error("try again");
        if (payload.value === 3) throw new PermanentJobError("give up");
        if (payload.value === 4) await new Promise(() => {});
      }),
    ],
    options,
    logger,
  );

  const before = Date.now();
  assert.equal(await runner.runBatch(), 8);

  assert.deepEqual(queue.completed, ["ok"]);
  const failures = new Map(queue.failed.map((f) => [f.id, f]));
  assert.equal(failures.size, 7);
  assert.equal(failures.get("retry")?.error, "try again");
  assert(failures.get("retry")!.retryAt!.getTime() >= before + 60_000);
  for (const id of ["last", "permanent", "unknown", "invalid", "abandoned"]) {
    assert.equal(failures.get(id)?.retryAt, null, id);
  }
  assert(failures.get("slow")?.retryAt, "a timed-out job is retried");
  assert.equal(failures.get("unknown")?.error, "No handler for missing");
  assert.equal(failures.get("invalid")?.error, "Invalid payload");
  assert.equal(seen.length, 5, "invalid and abandoned jobs never run");

  const runs = new Map(logger.find("job.run").map((e) => [e["job.id"], e]));
  assert.equal(runs.size, 8, "one job.run event per job");
  const outcome = (id: string) => [
    runs.get(id)?.["job.outcome"],
    runs.get(id)?.level,
  ];
  assert.deepEqual(outcome("ok"), ["completed", "info"]);
  assert.deepEqual(outcome("retry"), ["retry", "warn"]);
  assert.deepEqual(outcome("last"), ["failed", "error"]);
  assert.deepEqual(outcome("abandoned"), ["abandoned", "error"]);
  assert.equal(
    runs.get("ok")?.["request.id"],
    "req-12345678",
    "the job carries the request that enqueued it",
  );
  assert.equal(runs.get("retry")?.["error.type"], "Error");
  assert.equal(runs.get("ok")?.["worker.id"], "worker-a");
});

test("job worker logs a repeating failure once, then its recovery", async () => {
  const logger = new MockLogger();
  let calls = 0;
  const runBatch = async () => {
    calls += 1;
    if (calls <= 3) throw new Error("database is down");
    return 0;
  };
  const worker = new JobWorker(
    { runBatch },
    { enqueueDue: async () => {} },
    { pollMs: 0, scheduleEveryMs: 60_000 },
    logger,
  );
  worker.start();
  while (calls < 4) await new Promise((resolve) => setImmediate(resolve));
  await worker.stop();
  const failed = logger.find("job.poll_failed");
  assert.equal(failed.length, 1, "repeats are suppressed");
  assert.equal(failed[0]["failure.count"], 1);
  assert.deepEqual(
    logger.find("job.poll_recovered").map((e) => e["failure.count"]),
    [3],
  );
});

test("job scheduler enqueues one job per slot", async () => {
  const enqueued: INewJob[] = [];
  const scheduler = new JobScheduler(
    {
      enqueue: async (newJob) => {
        enqueued.push(newJob);
        return true;
      },
    },
    [{ kind: "tick", everyMs: 60_000 }],
  );
  await scheduler.enqueueDue(new Date(120_000));
  await scheduler.enqueueDue(new Date(179_999));
  await scheduler.enqueueDue(new Date(180_000));
  assert.deepEqual(
    enqueued.map((newJob) => [newJob.dedupeKey, newJob.runAt?.getTime()]),
    [
      ["schedule:tick:2", 120_000],
      ["schedule:tick:2", 120_000],
      ["schedule:tick:3", 180_000],
    ],
  );
});

test("job worker polls until stopped, even while waiting", async () => {
  const runBatch = mock.fn(async () => 0);
  const enqueueDue = mock.fn(async () => {});
  const worker = new JobWorker(
    { runBatch },
    { enqueueDue },
    { pollMs: 60_000, scheduleEveryMs: 60_000 },
  );
  worker.start();
  worker.start();
  await new Promise((resolve) => setImmediate(resolve));
  await worker.stop();
  assert.equal(runBatch.mock.callCount(), 1);
  assert.equal(enqueueDue.mock.callCount(), 1);
});

test(
  "PostgreSQL job queue claims, locks, retries and prunes",
  { skip: !connectionString },
  () =>
    withTestSchema("jobs", async (pool) => {
      await migrate(pool);
      const repository = new PostgresJobRepository();
      const lockTimeoutMs = 60_000;

      assert.equal(
        await repository.enqueue({ kind: "a", dedupeKey: "once" }),
        true,
      );
      assert.equal(
        await repository.enqueue({ kind: "a", dedupeKey: "once" }),
        false,
      );
      for (let index = 0; index < 9; index++) {
        await repository.enqueue({ kind: "b", payload: { index } });
      }
      await repository.enqueue({
        kind: "later",
        runAt: new Date(Date.now() + 60_000),
      });

      const [first, second] = await Promise.all([
        repository.claim("worker-a", 10, lockTimeoutMs),
        repository.claim("worker-b", 10, lockTimeoutMs),
      ]);
      const claims = [
        ...first.map((claimed) => ({ claimed, owner: "worker-a" })),
        ...second.map((claimed) => ({ claimed, owner: "worker-b" })),
      ];
      const ids = claims.map(({ claimed }) => claimed.id);
      assert.equal(ids.length, 10, "the future job is not due");
      assert.equal(new Set(ids).size, 10, "no job is claimed twice");
      assert.deepEqual(
        await repository.claim("worker-c", 10, lockTimeoutMs),
        [],
      );

      const [{ claimed: mine, owner }, retriedClaim] = claims;
      assert.equal(mine.attempts, 1);
      assert.equal(await repository.complete(mine.id, "someone-else"), false);
      assert.equal(await repository.complete(mine.id, owner), true);

      const retried = retriedClaim.claimed;
      await repository.fail(
        retried.id,
        retriedClaim.owner,
        "boom",
        new Date(Date.now() - 1),
      );
      const [again] = await repository.claim("worker-c", 1, lockTimeoutMs);
      assert.equal(again.id, retried.id);
      assert.equal(again.attempts, 2);
      await repository.fail(again.id, "worker-c", "dead", null);
      const dead = await pool.query(
        "SELECT failed_at, last_error, locked_by FROM jobs WHERE id = $1",
        [again.id],
      );
      assert(dead.rows[0].failed_at);
      assert.equal(dead.rows[0].last_error, "dead");
      assert.equal(dead.rows[0].locked_by, null);

      await pool.query(
        "UPDATE jobs SET locked_at = now() - interval '2 minutes' WHERE locked_by IS NOT NULL",
      );
      const reclaimed = await repository.claim("worker-d", 20, lockTimeoutMs);
      assert.equal(reclaimed.length, 8, "abandoned locks are claimed again");
      assert(reclaimed.every((claimed) => claimed.attempts === 2));

      assert.equal(await repository.prune(lockTimeoutMs), 0);
      await pool.query(
        "UPDATE jobs SET completed_at = now() - interval '1 day' WHERE id = $1",
        [mine.id],
      );
      await pool.query(
        "UPDATE jobs SET failed_at = now() - interval '1 day' WHERE id = $1",
        [again.id],
      );
      await new PruneJobsHandler({
        prune: (olderThanMs) => repository.prune(Math.min(olderThanMs, 1000)),
      }).run();
      const remaining = await pool.query("SELECT id FROM jobs");
      assert.equal(remaining.rowCount, 9);

      await LogScope.run({ "request.id": "req-12345678" }, () =>
        repository.enqueue({ kind: "traced" }),
      );
      const traced = (
        await repository.claim("worker-e", 20, lockTimeoutMs)
      ).find((claimed) => claimed.kind === "traced");
      assert.equal(
        traced?.correlationId,
        "req-12345678",
        "a job keeps the request ID that enqueued it",
      );
    }),
);
