import { performance } from "node:perf_hooks";
import {
  exceptionFields,
  LogScope,
  roundMs,
  silentLogger,
  type ILogger,
} from "../../logging";
import type { IJob } from "../../models/job";
import type { IJobRepository } from "../../repositories/job";
import { tryCatch } from "../../utils/tryCatch";
import type { IJobHandler } from "./IJobHandler";
import { PermanentJobError } from "./PermanentJobError";

const maxErrorLength = 1000;
const baseRetryDelayMs = 60_000;
const maxRetryDelayMs = 60 * 60_000;

export interface IJobRunnerOptions {
  workerId: string;
  batchSize: number;
  handlerTimeoutMs: number;
  /** Must exceed `handlerTimeoutMs`, or a running job could be claimed twice. */
  lockTimeoutMs: number;
}

/** How a run ended, recorded as `job.outcome` on its `job.run` event. */
export const JobOutcome = {
  completed: "completed",
  /** Failed; will run again at `job.retry_at`. */
  retry: "retry",
  failed: "failed",
  /** Reclaimed from a crashed worker after its last attempt. */
  abandoned: "abandoned",
} as const;

export type JobOutcome = (typeof JobOutcome)[keyof typeof JobOutcome];

/** One minute after the first attempt, doubling up to an hour. */
export function retryDelayMs(attempts: number): number {
  return Math.min(baseRetryDelayMs * 2 ** (attempts - 1), maxRetryDelayMs);
}

function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) =>
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    }),
  );
}

export class JobRunner {
  private readonly handlers: Map<string, IJobHandler>;

  constructor(
    private readonly repository: Pick<
      IJobRepository,
      "claim" | "complete" | "fail"
    >,
    handlers: readonly IJobHandler[],
    private readonly options: IJobRunnerOptions,
    private readonly logger: ILogger = silentLogger,
  ) {
    this.handlers = new Map(handlers.map((handler) => [handler.kind, handler]));
    if (this.handlers.size !== handlers.length) {
      throw new Error("Duplicate job handler kind");
    }
    if (options.lockTimeoutMs <= options.handlerTimeoutMs) {
      throw new Error("Job lock timeout must exceed the handler timeout");
    }
  }

  /** Claims and runs one batch; returns how many jobs were claimed. */
  async runBatch(): Promise<number> {
    const { workerId, batchSize, lockTimeoutMs } = this.options;
    const jobs = await this.repository.claim(
      workerId,
      batchSize,
      lockTimeoutMs,
    );
    for (const job of jobs) await this.run(job);
    return jobs.length;
  }

  /** Runs one job in its own log scope and writes its `job.run` event. */
  private run(job: IJob): Promise<void> {
    const correlation = {
      "job.id": job.id,
      ...(job.correlationId && { "request.id": job.correlationId }),
    };
    return LogScope.run(correlation, async (scope) => {
      const started = performance.now();
      const { workerId } = this.options;
      const error = await this.execute(job);
      const retryAt =
        error &&
        !(error instanceof PermanentJobError) &&
        job.attempts < job.maxAttempts
          ? new Date(Date.now() + retryDelayMs(job.attempts))
          : null;
      if (error) {
        await this.repository.fail(
          job.id,
          workerId,
          error.message.slice(0, maxErrorLength),
          retryAt,
        );
      } else {
        await this.repository.complete(job.id, workerId);
      }
      const outcome: JobOutcome = !error
        ? JobOutcome.completed
        : retryAt
          ? JobOutcome.retry
          : job.attempts > job.maxAttempts
            ? JobOutcome.abandoned
            : JobOutcome.failed;
      const fields = {
        ...correlation,
        "job.kind": job.kind,
        "job.attempt": job.attempts,
        "job.max_attempts": job.maxAttempts,
        "job.outcome": outcome,
        "worker.id": workerId,
        duration_ms: roundMs(performance.now() - started),
        ...(retryAt && { "job.retry_at": retryAt }),
        ...(error && { "error.type": error.name, ...exceptionFields(error) }),
        ...scope.annotations,
      };
      if (outcome === JobOutcome.completed) this.logger.info("job.run", fields);
      else if (outcome === JobOutcome.retry)
        this.logger.warn("job.run", fields);
      else this.logger.error("job.run", fields);
    });
  }

  private async execute(job: IJob): Promise<Error | null> {
    // Only a job reclaimed from a crashed worker can exceed its attempts.
    if (job.attempts > job.maxAttempts) {
      return new PermanentJobError("Abandoned too many times");
    }
    const handler = this.handlers.get(job.kind);
    if (!handler) return new PermanentJobError(`No handler for ${job.kind}`);
    const parsed = handler.payload.safeParse(job.payload);
    if (!parsed.success) return new PermanentJobError("Invalid payload");
    const signal = AbortSignal.timeout(this.options.handlerTimeoutMs);
    const [, error] = await tryCatch(() =>
      Promise.race([handler.run(parsed.data, signal), rejectOnAbort(signal)]),
    );
    return error;
  }
}
