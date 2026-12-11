import type { IJobRecord } from "../../../models";
import { describeJob } from "../../../view-models/job";
import { Button } from "../../actions/Button";
import { useNotifyError } from "../../notifications";
import styles from "./styles.module.css";

interface IJobRowProps {
  job: IJobRecord;
  /** Resolves to an error message, or `null` when it succeeded or did not run. */
  onRetry: (id: string) => Promise<string | null>;
  retryDisabled: boolean;
}

export function JobRow({ job, onRetry, retryDisabled }: IJobRowProps) {
  const notifyError = useNotifyError();
  const description = describeJob(job);

  function retry() {
    void onRetry(job.id).then((message) => {
      if (message) notifyError("job-retry-failed", message);
    });
  }

  return (
    <li className={styles.row}>
      <div className={styles.main}>
        <span className={styles.kind}>{job.kind}</span>
        <span className={styles.status} data-status={job.status}>
          {description.status}
        </span>
      </div>
      <p className={styles.meta}>
        {description.when} · {description.attempts}
      </p>
      {description.error && <p className={styles.error}>{description.error}</p>}
      {description.canRetry && (
        <Button
          className={styles.retry}
          compact
          type="button"
          onClick={retry}
          disabled={retryDisabled}
        >
          Retry
        </Button>
      )}
    </li>
  );
}
