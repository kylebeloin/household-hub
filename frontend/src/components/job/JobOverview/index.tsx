import { use } from "react";
import { JobStatus } from "../../../models";
import type { IJobDashboard } from "../../../view-models/job";
import { JobRow } from "../JobRow";
import styles from "./styles.module.css";

const counts = [
  { status: JobStatus.Queued, label: "Queued" },
  { status: JobStatus.Running, label: "Running" },
  { status: JobStatus.Failed, label: "Failed" },
  { status: JobStatus.Completed, label: "Completed" },
] as const;

interface IJobOverviewProps {
  promise: Promise<IJobDashboard>;
  onRetry: (id: string) => Promise<string | null>;
  retryDisabled: boolean;
}

/** Job counts by status, then the filtered jobs. */
export function JobOverview({
  promise,
  onRetry,
  retryDisabled,
}: IJobOverviewProps) {
  const { summary, jobs } = use(promise);
  return (
    <div className={styles.overview}>
      <dl className={styles.counts}>
        {counts.map(({ status, label }) => (
          <div className={styles.count} key={status}>
            <dt className={styles.countLabel}>{label}</dt>
            <dd className={styles.countValue}>{summary[status]}</dd>
          </div>
        ))}
      </dl>
      {jobs.length ? (
        <ul className={styles.list}>
          {jobs.map((job) => (
            <JobRow
              key={job.id}
              job={job}
              onRetry={onRetry}
              retryDisabled={retryDisabled}
            />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>No jobs here.</p>
      )}
    </div>
  );
}
