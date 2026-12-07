import { Suspense, type PropsWithChildren } from "react";
import type { IResourceStore } from "../../../utils/resource";
import { useNotifyError } from "../../notifications";
import { ErrorBoundary } from "../ErrorBoundary";
import styles from "./styles.module.css";

interface IResourceBoundaryProps extends PropsWithChildren {
  /** The resource whose promise `children` read; its refresh retries a failure. */
  store: IResourceStore<unknown>;
  /** Status text while it loads. */
  loading: string;
  /** Inline text when it failed, beside the retry button. */
  failure: string;
  /** The error notification; the key keeps repeated failures to one banner. */
  notification: { key: string; message: string };
}

/** Suspense and an ErrorBoundary for one resource, with a retry and a notification. */
export function ResourceBoundary({
  store,
  loading,
  failure,
  notification,
  children,
}: IResourceBoundaryProps) {
  const { promise, refresh, isRefreshing } = store;
  const notifyError = useNotifyError();
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={() => notifyError(notification.key, notification.message)}
      fallback={
        <div>
          <p>{failure}</p>
          <button
            className={styles.button}
            type="button"
            onClick={refresh}
            disabled={isRefreshing}
          >
            Try again
          </button>
        </div>
      }
    >
      <Suspense fallback={<p role="status">{loading}</p>}>{children}</Suspense>
    </ErrorBoundary>
  );
}
