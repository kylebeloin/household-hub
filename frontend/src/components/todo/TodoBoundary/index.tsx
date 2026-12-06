import { Suspense, type PropsWithChildren } from "react";
import { Link } from "react-router";
import { useHousehold, useHouseholdStore } from "../../../contexts/household";
import { TodoProvider, useTodoStore } from "../../../contexts/todo";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { useNotifyError } from "../../notifications";
import styles from "./styles.module.css";

function TodoLoadBoundary({ children }: PropsWithChildren) {
  const { promise, refresh, isRefreshing } = useTodoStore();
  const notifyError = useNotifyError();
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={() =>
        notifyError(
          "todos-unavailable",
          "We couldn't load your to-dos. Please try again.",
        )
      }
      fallback={
        <div>
          <p>Unable to load to-dos.</p>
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
      <Suspense fallback={<p role="status">Loading to-dos…</p>}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
}

function TodoScope({ children }: PropsWithChildren) {
  const household = useHousehold();
  if (!household) {
    return (
      <p>
        No household yet.{" "}
        <Link className={styles.link} to="/household">
          Set up your household
        </Link>{" "}
        to share to-dos.
      </p>
    );
  }
  return (
    <TodoProvider key={household.id}>
      <TodoLoadBoundary>{children}</TodoLoadBoundary>
    </TodoProvider>
  );
}

/** Loads the household, then its to-dos, and provides them to `children`. */
export function TodoBoundary({ children }: PropsWithChildren) {
  const { promise, refresh, isRefreshing } = useHouseholdStore();
  const notifyError = useNotifyError();
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={() =>
        notifyError(
          "household-unavailable",
          "We couldn't load your household. Please try again.",
        )
      }
      fallback={
        <div>
          <p>Unable to load your household.</p>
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
      <Suspense fallback={<p role="status">Loading household…</p>}>
        <TodoScope>{children}</TodoScope>
      </Suspense>
    </ErrorBoundary>
  );
}
