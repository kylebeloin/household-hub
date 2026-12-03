import { use } from "react";
import type { IHealth } from "../../../models";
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

export function HealthStatus({ promise }: { promise: Promise<IHealth> }) {
  const health = use(promise);

  return (
    <dl className={styles.list}>
      <StatusRow label="Service" value={health.status} />
      <StatusRow label="Database" value={health.database} />
    </dl>
  );
}
