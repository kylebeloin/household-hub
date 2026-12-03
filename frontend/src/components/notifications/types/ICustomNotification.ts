import type { JSX } from "react";
import type { NotificationType } from "../NotificationType";
import type { INotification } from "./INotification";

/** A notification whose body is any JSX element. */
export interface ICustomNotification extends INotification {
  type: typeof NotificationType.Custom;

  content: JSX.Element;
}
