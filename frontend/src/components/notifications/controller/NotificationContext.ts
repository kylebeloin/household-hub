import { createContext } from "react";
import type { INotificationController } from "./useNotificationController";

export const NotificationContext = createContext<INotificationController>({
  notificationQueue: [],
  queueNotification: () => {
    throw new Error("queueNotification called outside NotificationProvider.");
  },
  deleteNotification: () => {
    throw new Error("deleteNotification called outside NotificationProvider.");
  },
});
NotificationContext.displayName = "NotificationContext";
