import { useCallback, useRef, useState } from "react";
import { v4 as uuid } from "uuid";
import type { INotification, IQueuedNotification } from "../types";

const DEFAULT_DURATION_MS = 10_000;

/** State and callbacks for notification management, provided through `NotificationContext`. */
export interface INotificationController {
  /** Notifications currently shown, oldest first. */
  notificationQueue: IQueuedNotification[];

  /** Queues a notification and returns its id. A repeated `key` replaces the earlier entry. */
  queueNotification: (notification: INotification) => string;

  /** Removes a queued notification by id. */
  deleteNotification: (notificationID: string) => void;
}

export function useNotificationController(): INotificationController {
  const [queue, setQueue] = useState<IQueuedNotification[]>([]);
  const timeouts = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const deleteNotification = useCallback((id: string) => {
    clearTimeout(timeouts.current.get(id));
    timeouts.current.delete(id);
    setQueue((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const queueNotification = useCallback(
    (notification: INotification) => {
      const id = notification.key ?? uuid();

      // Restart the timer when a keyed notification is queued again.
      clearTimeout(timeouts.current.get(id));
      timeouts.current.set(
        id,
        setTimeout(
          () => deleteNotification(id),
          notification.options?.duration ?? DEFAULT_DURATION_MS,
        ),
      );

      const queued: IQueuedNotification = {
        ...notification,
        id,
        close: () => deleteNotification(id),
      };
      setQueue((previous) => [
        ...previous.filter((item) => item.id !== id),
        queued,
      ]);

      return id;
    },
    [deleteNotification],
  );

  return { notificationQueue: queue, queueNotification, deleteNotification };
}
