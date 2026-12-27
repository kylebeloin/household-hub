import type { z } from "zod";
import { recordSecurityEvent, SecurityEvent } from "../../logging";
import type { IJobDashboardRepository } from "../../repositories/job";
import { jobListQuerySchema } from "./jobSchemas";

export class JobDashboardService {
  constructor(private readonly repository: IJobDashboardRepository) {}

  summary(actorId: string) {
    return this.repository.summary(actorId);
  }
  list(actorId: string, query: z.input<typeof jobListQuerySchema>) {
    return this.repository.list(actorId, jobListQuerySchema.parse(query));
  }
  async retry(actorId: string, id: string) {
    const result = await this.repository.retry(actorId, id);
    if (!result[1]) {
      recordSecurityEvent(SecurityEvent.authzAdmin, {
        "security.reason": "job_retry",
        "job.id": id,
      });
    }
    return result;
  }
}
