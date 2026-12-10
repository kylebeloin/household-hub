import type { z } from "zod";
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
  retry(actorId: string, id: string) {
    return this.repository.retry(actorId, id);
  }
}
