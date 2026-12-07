import { Suspense, type PropsWithChildren, type ReactNode } from "react";
import type { IResourceStore } from "../../../utils/resource";
import { usePolling } from "../../../utils/resource";
import { useNotifyError } from "../../notifications";
import { ErrorBoundary } from "../ErrorBoundary";
import styles from "./styles.module.css";

export interface IBoundaryProps extends PropsWithChildren {
  /** Shown while `children` load and, dimmed, behind a failure; size it like `children`. */
  fallback: ReactNode;
  /** Reload every this many milliseconds while the page is visible, which also retries a failure. */
  refreshEvery?: number;
}

interface IResourceBoundaryProps extends IBoundaryProps {
  /** The resource whose promise `children` read; its refresh retries a failure. */
  store: IResourceStore<unknown>;
  /** Inline text when it failed, beside the retry button. */
  failure: string;
  /** The error notification; the key keeps repeated failures to one banner. */
  notification: { key: string; message: string };
}

interface IFailureProps {
  fallback: ReactNode;
  failure: string;
  onRetry: () => void;
  isRetrying: boolean;
}

/** The failure and its retry over the still, dimmed skeleton, so the layout keeps its size. */
function Failure({ fallback, failure, onRetry, isRetrying }: IFailureProps) {
  return (
    <div className={styles.failed}>
      <div className={styles.placeholder} aria-hidden="true" inert>
        {fallback}
      </div>
      <div className={styles.failure}>
        <p className={styles.message}>{failure}</p>
        <button
          className={styles.button}
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
        >
          Try again
        </button>
      </div>
    </div>
  );
}

/** Suspense and an ErrorBoundary for one resource, with a retry and a notification. */
export function ResourceBoundary({
  store,
  fallback,
  failure,
  notification,
  refreshEvery,
  children,
}: IResourceBoundaryProps) {
  const { promise, refresh, isRefreshing } = store;
  const notifyError = useNotifyError();
  usePolling(refresh, refreshEvery);
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={() => notifyError(notification.key, notification.message)}
      fallback={
        <Failure
          fallback={fallback}
          failure={failure}
          onRetry={refresh}
          isRetrying={isRefreshing}
        />
      }
    >
      <Suspense fallback={fallback}>{children}</Suspense>
    </ErrorBoundary>
  );
}
