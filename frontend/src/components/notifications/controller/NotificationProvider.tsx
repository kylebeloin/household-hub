import type { PropsWithChildren } from "react";
import { NotificationContext } from "./NotificationContext";
import { useNotificationController } from "./useNotificationController";

export function NotificationProvider({ children }: PropsWithChildren) {
  const controller = useNotificationController();
  return (
    <NotificationContext value={controller}>{children}</NotificationContext>
  );
}
