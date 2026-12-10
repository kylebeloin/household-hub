import { JobStatus, type IJobRecord } from "../../models";

/** The dashboard's status filter: one status, or every job. */
export type JobFilter = JobStatus | "all";

export const jobFilters: readonly { value: JobFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: JobStatus.Queued, label: "Queued" },
  { value: JobStatus.Running, label: "Running" },
  { value: JobStatus.Failed, label: "Failed" },
  { value: JobStatus.Completed, label: "Completed" },
];

export interface IJobDescription {
  status: string;
  attempts: string;
  /** What happened last, or what happens next, and when. */
  when: string;
  error: string | null;
  canRetry: boolean;
}

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function at(iso: string | null): string {
  return iso ? dateTime.format(new Date(iso)) : "";
}

/** Display text for one job row. */
export function describeJob(job: IJobRecord): IJobDescription {
  const isRetrying = job.status === JobStatus.Queued && job.lastError !== null;
  const describe: Record<JobStatus, () => [string, string]> = {
    [JobStatus.Queued]: () => [
      isRetrying ? "Retrying" : "Queued",
      `Runs ${at(job.runAt)}`,
    ],
    [JobStatus.Running]: () => [
      "Running",
      `Started ${at(job.lockedAt)} on ${job.lockedBy}`,
    ],
    [JobStatus.Completed]: () => [
      "Completed",
      `Finished ${at(job.completedAt)}`,
    ],
    [JobStatus.Failed]: () => ["Failed", `Gave up ${at(job.failedAt)}`],
  };
  const [status, when] = describe[job.status]();
  return {
    status,
    attempts: `${job.attempts} of ${job.maxAttempts} attempts`,
    when,
    error: job.lastError,
    canRetry: job.status === JobStatus.Failed,
  };
}
