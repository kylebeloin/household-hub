import { setTimeout as sleep } from "node:timers/promises";
import { tryCatch } from "../../utils/tryCatch";
import type { JobRunner } from "./JobRunner";
import type { JobScheduler } from "./JobScheduler";

export interface IJobWorkerOptions {
  /** Wait between polls while the queue is empty. */
  pollMs: number;
  scheduleEveryMs: number;
}

/** Polls for jobs and enqueues scheduled ones until stopped. */
export class JobWorker {
  private controller: AbortController | null = null;
  private loop: Promise<void> | null = null;

  constructor(
    private readonly runner: Pick<JobRunner, "runBatch">,
    private readonly scheduler: Pick<JobScheduler, "enqueueDue">,
    private readonly options: IJobWorkerOptions,
  ) {}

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
        if (error) console.error(`Job scheduling failed: ${error.message}`);
        else nextScheduleAt = Date.now() + this.options.scheduleEveryMs;
      }
      const [claimed, error] = await tryCatch(() => this.runner.runBatch());
      if (error) console.error(`Job polling failed: ${error.message}`);
      if (!claimed) {
        await tryCatch(() => sleep(this.options.pollMs, undefined, { signal }));
      }
    }
  }
}
