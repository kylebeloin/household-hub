import { silentLogger, type ILogger } from "../../logging";
import type { IJobRepository } from "../../repositories/job";
import type { IJobSchedule } from "./IJobSchedule";

export class JobScheduler {
  constructor(
    private readonly repository: Pick<IJobRepository, "enqueue">,
    private readonly schedules: readonly IJobSchedule[],
    private readonly logger: ILogger = silentLogger,
  ) {}

  /** Enqueues each schedule's current slot once, however many workers call this. */
  async enqueueDue(now = new Date()): Promise<void> {
    for (const schedule of this.schedules) {
      const slot = Math.floor(now.getTime() / schedule.everyMs);
      const runAt = new Date(slot * schedule.everyMs);
      const enqueued = await this.repository.enqueue({
        kind: schedule.kind,
        payload: schedule.payload,
        runAt,
        dedupeKey: `schedule:${schedule.kind}:${slot}`,
      });
      if (enqueued) {
        this.logger.info("job.scheduled", {
          "job.kind": schedule.kind,
          "job.run_at": runAt,
        });
      }
    }
  }
}
