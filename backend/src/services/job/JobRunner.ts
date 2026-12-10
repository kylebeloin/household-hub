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

  private async run(job: IJob): Promise<void> {
    const { workerId } = this.options;
    const error = await this.execute(job);
    if (!error) {
      await this.repository.complete(job.id, workerId);
      return;
    }
    const message = error.message.slice(0, maxErrorLength);
    const retry =
      !(error instanceof PermanentJobError) && job.attempts < job.maxAttempts;
    console.error(
      `Job ${job.kind} ${job.id} failed on attempt ${job.attempts}: ${message}`,
    );
    await this.repository.fail(
      job.id,
      workerId,
      message,
      retry ? new Date(Date.now() + retryDelayMs(job.attempts)) : null,
    );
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
