import type { INotification } from "./INotification";

/** A notification that has been added to the notification queue. */
export interface IQueuedNotification extends INotification {
  /** The notification's key if it has one, otherwise a generated UUID. */
  id: string;

  /** Manually dismisses the notification. */
  close: () => void;
}
