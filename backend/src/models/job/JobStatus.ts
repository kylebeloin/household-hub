export const JobStatus = {
  Queued: "queued",
  Running: "running",
  Completed: "completed",
  Failed: "failed",
} as const;

export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];
