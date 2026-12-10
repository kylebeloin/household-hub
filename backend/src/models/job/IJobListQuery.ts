import type { JobStatus } from "./JobStatus";

export interface IJobListQuery {
  status?: JobStatus;
  limit: number;
}
