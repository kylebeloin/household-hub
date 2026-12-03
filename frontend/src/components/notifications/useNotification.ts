import { use } from "react";
import { NotificationContext } from "./controller/NotificationContext";
import type { INotification } from "./types";

/** Returns a function that queues a notification and returns its id. */
export function useNotification(): (notification: INotification) => string {
  const { queueNotification } = use(NotificationContext);
  return queueNotification;
}
