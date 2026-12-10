import type { IJob, INewJob } from "../../models/job";

export interface IJobRepository {
  /** Returns false when a job with the same `dedupeKey` already exists. */
  enqueue(job: INewJob): Promise<boolean>;
  /**
   * Locks up to `limit` due jobs for `workerId`. A lock older than
   * `lockTimeoutMs` is treated as abandoned and the job is claimed again.
   */
  claim(
    workerId: string,
    limit: number,
    lockTimeoutMs: number,
  ): Promise<IJob[]>;
  /** Returns false when `workerId` no longer holds the lock. */
  complete(id: string, workerId: string): Promise<boolean>;
  /** Unlocks the job to run again at `retryAt`, or fails it for good when `retryAt` is null. */
  fail(
    id: string,
    workerId: string,
    error: string,
    retryAt: Date | null,
  ): Promise<boolean>;
  /** Deletes finished jobs older than `olderThanMs`; returns how many. */
  prune(olderThanMs: number): Promise<number>;
}
