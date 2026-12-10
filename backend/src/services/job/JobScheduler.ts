import type { IJobRepository } from "../../repositories/job";
import type { IJobSchedule } from "./IJobSchedule";

export class JobScheduler {
  constructor(
    private readonly repository: Pick<IJobRepository, "enqueue">,
    private readonly schedules: readonly IJobSchedule[],
  ) {}

  /** Enqueues each schedule's current slot once, however many workers call this. */
  async enqueueDue(now = new Date()): Promise<void> {
    for (const schedule of this.schedules) {
      const slot = Math.floor(now.getTime() / schedule.everyMs);
      await this.repository.enqueue({
        kind: schedule.kind,
        payload: schedule.payload,
        runAt: new Date(slot * schedule.everyMs),
        dedupeKey: `schedule:${schedule.kind}:${slot}`,
      });
    }
  }
}
