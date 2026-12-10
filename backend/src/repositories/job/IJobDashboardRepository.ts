import type { DomainError } from "../../errors";
import type { IJobListQuery, IJobRecord, IJobSummary } from "../../models/job";
import type { Result } from "../../utils/types";

/** Admin-only reads and actions for the jobs dashboard. */
export interface IJobDashboardRepository {
  summary(actorId: string): Promise<Result<IJobSummary, DomainError>>;
  /** Most recently updated first. */
  list(
    actorId: string,
    query: IJobListQuery,
  ): Promise<Result<IJobRecord[], DomainError>>;
  /** Queues a failed job to run now with its attempts reset. */
  retry(actorId: string, id: string): Promise<Result<IJobRecord, DomainError>>;
}
