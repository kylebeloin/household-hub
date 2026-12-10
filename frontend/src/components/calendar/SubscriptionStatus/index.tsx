import { useSubscriptionStatusViewModel } from "../../../view-models/calendar";
import { useNotifyError } from "../../notifications";
import styles from "./styles.module.css";

interface ISubscriptionStatusProps {
  calendarId: string;
  calendarName: string;
}

/** When a subscribed calendar last synced, or why it failed, with "Sync now". */
export function SubscriptionStatus({
  calendarId,
  calendarName,
}: ISubscriptionStatusProps) {
  const vm = useSubscriptionStatusViewModel(calendarId);
  const notifyError = useNotifyError();

  function sync() {
    void vm.sync().then((message) => {
      if (message) notifyError(`calendar-sync-${calendarId}`, message);
    });
  }

  return (
    <div className={styles.status}>
      <p className={vm.failed ? styles.failed : styles.text} aria-live="polite">
        {vm.syncing ? "Syncing…" : vm.status}
      </p>
      {vm.canSync && (
        <button
          className={styles.button}
          type="button"
          onClick={sync}
          disabled={vm.syncing}
          aria-label={`Sync ${calendarName} now`}
        >
          Sync now
        </button>
      )}
    </div>
  );
}
