import { use } from "react";
import { NotificationContext } from "../controller/NotificationContext";
import { NotificationBody } from "../NotificationBody";
import styles from "./styles.module.css";

/** Shows queued notifications that are not errors as a stack of toasts. */
export function NotificationToasts() {
  const { notificationQueue } = use(NotificationContext);
  const toasts = notificationQueue.filter(({ options }) => !options?.isError);

  // The live region stays mounted so screen readers announce toasts added later.
  return (
    <div className={styles.region} aria-live="polite">
      {toasts.map((notification) => (
        <div key={notification.id} className={styles.toast}>
          <NotificationBody notification={notification} />
          <button
            className={styles.dismiss}
            type="button"
            aria-label="Dismiss notification"
            onClick={notification.close}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
