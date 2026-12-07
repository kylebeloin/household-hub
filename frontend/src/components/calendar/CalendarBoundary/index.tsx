import { Suspense, type PropsWithChildren } from "react";
import { Link } from "react-router";
import { CalendarProvider, useCalendarStore } from "../../../contexts/calendar";
import { useHousehold, useHouseholdStore } from "../../../contexts/household";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { useNotifyError } from "../../notifications";
import styles from "./styles.module.css";

interface IRetryProps {
  message: string;
  onRetry: () => void;
  disabled: boolean;
}

function Retry({ message, onRetry, disabled }: IRetryProps) {
  return (
    <div>
      <p>{message}</p>
      <button
        className={styles.button}
        type="button"
        onClick={onRetry}
        disabled={disabled}
      >
        Try again
      </button>
    </div>
  );
}

function CalendarLoadBoundary({ children }: PropsWithChildren) {
  const { promise, refresh, isRefreshing } = useCalendarStore();
  const notifyError = useNotifyError();
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={() =>
        notifyError(
          "calendars-unavailable",
          "We couldn't load your calendars. Please try again.",
        )
      }
      fallback={
        <Retry
          message="Unable to load calendars."
          onRetry={refresh}
          disabled={isRefreshing}
        />
      }
    >
      <Suspense fallback={<p role="status">Loading calendars…</p>}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
}

function CalendarScope({ children }: PropsWithChildren) {
  const household = useHousehold();
  if (!household) {
    return (
      <p>
        No household yet.{" "}
        <Link className={styles.link} to="/household">
          Set up your household
        </Link>{" "}
        to share a calendar.
      </p>
    );
  }
  return (
    <CalendarProvider key={household.id}>
      <CalendarLoadBoundary>{children}</CalendarLoadBoundary>
    </CalendarProvider>
  );
}

/** Loads the household, then its calendars, and provides them to `children`. */
export function CalendarBoundary({ children }: PropsWithChildren) {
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
        <Retry
          message="Unable to load your household."
          onRetry={refresh}
          disabled={isRefreshing}
        />
      }
    >
      <Suspense fallback={<p role="status">Loading household…</p>}>
        <CalendarScope>{children}</CalendarScope>
      </Suspense>
    </ErrorBoundary>
  );
}
