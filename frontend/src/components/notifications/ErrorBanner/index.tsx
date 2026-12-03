import { use } from "react";
import { NotificationContext } from "../controller/NotificationContext";
import { NotificationBody } from "../NotificationBody";
import styles from "./styles.module.css";

/** Shows queued notifications flagged `options.isError` until dismissed or expired. */
export function ErrorBanner() {
  const { notificationQueue } = use(NotificationContext);
  const errors = notificationQueue.filter(({ options }) => options?.isError);

  if (errors.length === 0) return null;

  return (
    <div className={styles.banner} role="alert">
      <ul className={styles.list}>
        {errors.map((notification) => (
          <li key={notification.id} className={styles.item}>
            <NotificationBody notification={notification} />
            <button
              className={styles.dismiss}
              type="button"
              onClick={notification.close}
            >
              Dismiss
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
