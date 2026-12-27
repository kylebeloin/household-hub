import { z } from "zod";
import { LogScope } from "../../logging";
import type { IJobRepository } from "../../repositories/job";
import type { IJobHandler } from "./IJobHandler";

const retentionMs = 14 * 24 * 60 * 60_000;

/** Deletes finished jobs, which are kept for a while so scheduled slots are not run twice. */
export class PruneJobsHandler implements IJobHandler {
  readonly kind = "jobs.prune";
  readonly payload = z.object({});

  constructor(private readonly repository: Pick<IJobRepository, "prune">) {}

  async run(): Promise<void> {
    const pruned = await this.repository.prune(retentionMs);
    LogScope.annotate({ "job.pruned_count": pruned });
  }
}
