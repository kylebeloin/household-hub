import { useOfflineStatus } from "../../../contexts/offline";
import styles from "./styles.module.css";

function formatUpdatedAt(timestamp: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export function OfflineBanner() {
  const { isOffline, lastUpdatedAt } = useOfflineStatus();
  const message = !isOffline
    ? ""
    : lastUpdatedAt
      ? `Offline. Showing data last saved ${formatUpdatedAt(lastUpdatedAt)}.`
      : "Offline. Some data may be unavailable until this device reconnects.";

  return (
    <div
      className={styles.banner}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {message}
    </div>
  );
}
