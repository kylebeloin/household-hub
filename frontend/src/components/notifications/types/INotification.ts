import type { NotificationType } from "../NotificationType";

/** Describes a notification that can be shown by passing it to `useNotification`. */
export interface INotification {
  /** Notification contents. */
  content: unknown;

  /** Notification type. */
  type: NotificationType;

  /** Notifications sharing a key replace one another instead of stacking. */
  key?: string;

  /** Optional callback to run on click/tap. */
  onClick?: () => void;

  /** Notification display options. */
  options?: {
    /** Use error styling and show in the error banner. */
    isError?: boolean;

    /** Milliseconds before the notification is dismissed automatically. */
    duration?: number;
  };
}
