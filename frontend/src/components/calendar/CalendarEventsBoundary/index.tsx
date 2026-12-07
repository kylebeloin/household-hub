import { Suspense, type PropsWithChildren } from "react";
import { useCalendarEventsStore } from "../../../contexts/calendar";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { useNotifyError } from "../../notifications";
import styles from "./styles.module.css";

/** Shows the range's occurrences once they load, with a retry when they fail. */
export function CalendarEventsBoundary({ children }: PropsWithChildren) {
  const { promise, refresh, isRefreshing } = useCalendarEventsStore();
  const notifyError = useNotifyError();
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={() =>
        notifyError(
          "events-unavailable",
          "We couldn't load your events. Please try again.",
        )
      }
      fallback={
        <div>
          <p>Unable to load events.</p>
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
      <Suspense fallback={<p role="status">Loading events…</p>}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
}
