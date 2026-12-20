import { setTimeout as sleep } from "node:timers/promises";
import { exceptionFields, silentLogger, type ILogger } from "../../logging";
import { tryCatch } from "../../utils/tryCatch";
import type { JobRunner } from "./JobRunner";
import type { JobScheduler } from "./JobScheduler";

export interface IJobWorkerOptions {
  /** Wait between polls while the queue is empty. */
  pollMs: number;
  scheduleEveryMs: number;
}

/** While a step keeps failing (the database is down), repeat its error at most this often. */
const repeatFailureLogMs = 5 * 60_000;

/**
 * Logs a repeating failure once, then at most every `repeatFailureLogMs`
 * with a count, and once more when it recovers.
 */
class FailureLog {
  private failures = 0;
  private loggedAt = 0;

  constructor(
    private readonly logger: ILogger,
    private readonly event: string,
  ) {}

  failed(error: Error): void {
    this.failures += 1;
    const now = Date.now();
    if (this.failures > 1 && now - this.loggedAt < repeatFailureLogMs) return;
    this.loggedAt = now;
    this.logger.error(`${this.event}_failed`, {
      "failure.count": this.failures,
      ...exceptionFields(error),
    });
  }

  succeeded(): void {
    if (!this.failures) return;
    this.logger.info(`${this.event}_recovered`, {
      "failure.count": this.failures,
    });
    this.failures = 0;
  }
}

/** Polls for jobs and enqueues scheduled ones until stopped. */
export class JobWorker {
  private controller: AbortController | null = null;
  private loop: Promise<void> | null = null;
  private readonly scheduleLog: FailureLog;
  private readonly pollLog: FailureLog;

  constructor(
    private readonly runner: Pick<JobRunner, "runBatch">,
    private readonly scheduler: Pick<JobScheduler, "enqueueDue">,
    private readonly options: IJobWorkerOptions,
    logger: ILogger = silentLogger,
  ) {
    this.scheduleLog = new FailureLog(logger, "job.schedule");
    this.pollLog = new FailureLog(logger, "job.poll");
  }

  start(): void {
    if (this.loop) return;
    this.controller = new AbortController();
    this.loop = this.run(this.controller.signal);
  }

  /** Lets the current batch finish, then resolves. */
  async stop(): Promise<void> {
    this.controller?.abort();
    await this.loop;
    this.controller = null;
    this.loop = null;
  }

  private async run(signal: AbortSignal): Promise<void> {
    let nextScheduleAt = 0;
    while (!signal.aborted) {
      if (Date.now() >= nextScheduleAt) {
        const [, error] = await tryCatch(() => this.scheduler.enqueueDue());
        if (error) this.scheduleLog.failed(error);
        else {
          this.scheduleLog.succeeded();
          nextScheduleAt = Date.now() + this.options.scheduleEveryMs;
        }
      }
      const [claimed, error] = await tryCatch(() => this.runner.runBatch());
      if (error) this.pollLog.failed(error);
      else this.pollLog.succeeded();
      if (!claimed) {
        await tryCatch(() => sleep(this.options.pollMs, undefined, { signal }));
      }
    }
  }
}
