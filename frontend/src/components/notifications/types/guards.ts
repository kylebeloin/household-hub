import { NotificationType } from "../NotificationType";
import type { IBasicNotification } from "./IBasicNotification";
import type { ICustomNotification } from "./ICustomNotification";
import type { INotification } from "./INotification";

export function isBasicNotification<T extends INotification>(
  notification: T,
): notification is T & IBasicNotification {
  return notification.type === NotificationType.Basic;
}

export function isCustomNotification<T extends INotification>(
  notification: T,
): notification is T & ICustomNotification {
  return notification.type === NotificationType.Custom;
}
