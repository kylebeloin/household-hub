import { Suspense, type PropsWithChildren } from "react";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { NotificationType, useNotification } from "../../notifications";
import { useUser } from "../UserProvider";

export function AuthBoundary({ children }: PropsWithChildren) {
  const { userPromise, refresh, isRefreshing } = useUser();
  const notify = useNotification();
  return (
    <ErrorBoundary
      resetKeys={[userPromise]}
      onError={() =>
        notify({
          type: NotificationType.Basic,
          key: "session-unavailable",
          content: {
            title: "Session unavailable",
            body: "We couldn't check your session. Please try again.",
          },
          options: { isError: true },
        })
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
