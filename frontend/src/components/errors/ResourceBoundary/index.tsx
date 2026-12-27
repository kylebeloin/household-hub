import {
  Suspense,
  useEffect,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import type { IResourceStore } from "../../../utils/resource";
import { usePolling } from "../../../utils/resource";
import { errorFields, LogService } from "../../../services/logging";
import { Button } from "../../actions/Button";
import { useNotifyError } from "../../notifications";
import { ErrorBoundary } from "../ErrorBoundary";
import styles from "./styles.module.css";

export interface IBoundaryProps extends PropsWithChildren {
  /** Shown while `children` load and, dimmed, behind a failure; size it like `children`. */
  fallback: ReactNode;
  /** Reload every this many milliseconds while the page is visible, which also retries a failure. */
  refreshEvery?: number;
  /** Stable resource name for slow-load diagnostics. */
  name?: string;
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
  reference: string | null;
  onRetry: () => void;
  isRetrying: boolean;
}

/** The failure and its retry over the still, dimmed skeleton, so the layout keeps its size. */
function Failure({
  fallback,
  failure,
  reference,
  onRetry,
  isRetrying,
}: IFailureProps) {
  return (
    <div className={styles.failed}>
      <div className={styles.placeholder} aria-hidden="true" inert>
        {fallback}
      </div>
      <div className={styles.failure}>
        <p className={styles.message}>{failure}</p>
        {reference && <p className={styles.message}>Reference: {reference}</p>}
        <Button type="button" onClick={onRetry} disabled={isRetrying}>
          Try again
        </Button>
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
  name = "unknown",
  children,
}: IResourceBoundaryProps) {
  const { promise, refresh, isRefreshing } = store;
  const notifyError = useNotifyError();
  const [reference, setReference] = useState<string | null>(null);
  usePolling(refresh, refreshEvery);
  useEffect(() => {
    let settled = false;
    void promise.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    const timer = setTimeout(() => {
      if (!settled)
        LogService.instance.warn("resource.slow", { "resource.name": name });
    }, 8_000);
    return () => clearTimeout(timer);
  }, [name, promise]);
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={(error) => {
        const id = LogService.instance.error("resource.error_boundary", {
          ...errorFields(error),
          "resource.name": name,
        });
        setReference(id);
        notifyError(
          notification.key,
          `${notification.message} Reference: ${id}`,
        );
      }}
      fallback={
        <Failure
          fallback={fallback}
          failure={failure}
          reference={reference}
          onRetry={refresh}
          isRetrying={isRefreshing}
        />
      }
    >
      <Suspense fallback={fallback}>{children}</Suspense>
    </ErrorBoundary>
  );
}
