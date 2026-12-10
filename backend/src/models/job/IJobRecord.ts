import type { JobStatus } from "./JobStatus";

/** A job as the admin dashboard sees it; the payload is left out on purpose. */
export interface IJobRecord {
  id: string;
  kind: string;
  /** `queued` includes jobs waiting to retry; check `lastError`. */
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  runAt: string;
  lockedBy: string | null;
  lockedAt: string | null;
  lastError: string | null;
  completedAt: string | null;
  failedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
