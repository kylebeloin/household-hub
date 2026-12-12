import type { IQueuedNotification } from "../types";
import { isBasicNotification, isCustomNotification } from "../types/guards";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

function Content({ notification }: { notification: IQueuedNotification }) {
  if (isBasicNotification(notification)) {
    const { title, body } = notification.content;
    return (
      <>
        {title && <strong>{title}</strong>}
        <span>{body}</span>
      </>
    );
  }
  if (isCustomNotification(notification)) return notification.content;
  return null;
}

export function NotificationBody({
  notification,
}: {
  notification: IQueuedNotification;
}) {
  if (!notification.onClick) {
    return (
      <div className={styles.body}>
        <Content notification={notification} />
      </div>
    );
  }

  return (
    <button
      className={classes(styles.body, styles.clickable)}
      type="button"
      onClick={notification.onClick}
    >
      <Content notification={notification} />
    </button>
  );
}
