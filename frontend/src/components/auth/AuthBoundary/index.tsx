import { Suspense, type PropsWithChildren } from "react";
import { useUserStore } from "../../../contexts/user";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { useNotifyError } from "../../notifications";

export function AuthBoundary({ children }: PropsWithChildren) {
  const { promise, refresh, isRefreshing } = useUserStore();
  const notifyError = useNotifyError();
  return (
    <ErrorBoundary
      resetKeys={[promise]}
      onError={() =>
        notifyError(
          "session-unavailable",
          "We couldn't check your session. Please try again.",
        )
      }
      fallback={
        <div>
          <p>Unable to check your session.</p>
          <button type="button" onClick={refresh} disabled={isRefreshing}>
            Try again
          </button>
        </div>
      }
    >
      <Suspense fallback={<p role="status">Checking session…</p>}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
}
