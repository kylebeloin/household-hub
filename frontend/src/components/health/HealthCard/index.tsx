import type { IHealth } from "../../../models";
import { useHealthViewModel } from "../../../view-models/useHealthViewModel";
import styles from "./styles.module.css";

function StatusRow({
  label,
  value,
}: {
  label: string;
  value: IHealth["status"];
}) {
  return (
    <div className={styles.row}>
      <dt>{label}</dt>
      <dd className={styles.value}>
        {value === "ok" ? "Operational" : "Error"}
      </dd>
    </div>
  );
}

export function HealthCard() {
  const { health, state, refresh } = useHealthViewModel();

  return (
    <section className={styles.card} aria-labelledby="health-heading">
      <div className={styles.header}>
        <h2 className={styles.title} id="health-heading">
          System status
        </h2>
        <button
          className={styles.refresh}
          type="button"
          onClick={refresh}
          disabled={state === "loading"}
        >
          Refresh
        </button>
      </div>
      <div role="status" aria-live="polite">
        {state === "loading" && <p>Checking connection…</p>}
        {state === "error" && (
          <p>Unable to check system status. Please try again.</p>
        )}
        {state === "success" && health && (
          <dl className={styles.list}>
            <StatusRow label="Service" value={health.status} />
            <StatusRow label="Database" value={health.database} />
          </dl>
        )}
      </div>
    </section>
  );
}
