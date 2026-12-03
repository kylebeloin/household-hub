import type { NotificationType } from "../NotificationType";
import type { INotification } from "./INotification";

/** A simple notification with a body and an optional title. */
export interface IBasicNotification extends INotification {
  type: typeof NotificationType.Basic;

  content: {
    body: string;
    title?: string;
  };
}
