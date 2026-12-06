import { NotificationType } from "./NotificationType";
import { useNotification } from "./useNotification";

/** Returns a function that queues an error notification; a repeated `key` replaces the earlier one. */
export function useNotifyError(): (key: string, message: string) => string {
  const notify = useNotification();
  return (key, message) =>
    notify({
      type: NotificationType.Basic,
      key,
      content: { body: message },
      options: { isError: true },
    });
}
