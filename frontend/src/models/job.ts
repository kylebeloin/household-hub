import { z } from "zod";

export const JobStatus = {
  Queued: "queued",
  Running: "running",
  Completed: "completed",
  Failed: "failed",
} as const;

export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];

/** A background job as the admin dashboard sees it; the API never sends payloads. */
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

/** Number of jobs in each status. */
export interface IJobSummary {
  queued: number;
  running: number;
  completed: number;
  failed: number;
}

export const jobRecordSchema = z.object({
  id: z.string(),
  kind: z.string(),
  status: z.enum(JobStatus),
  attempts: z.number().int(),
  maxAttempts: z.number().int(),
  runAt: z.string(),
  lockedBy: z.string().nullable(),
  lockedAt: z.string().nullable(),
  lastError: z.string().nullable(),
  completedAt: z.string().nullable(),
  failedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IJobRecord>;

const count = z.number().int().nonnegative();

export const jobSummarySchema = z.object({
  queued: count,
  running: count,
  completed: count,
  failed: count,
}) satisfies z.ZodType<IJobSummary>;
