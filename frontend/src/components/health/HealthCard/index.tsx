import { Suspense } from "react";
import { useHealthViewModel } from "../../../view-models/useHealthViewModel";
import { ErrorBoundary } from "../../errors/ErrorBoundary";
import { NotificationType, useNotification } from "../../notifications";
import { HealthStatus } from "../HealthStatus";
import styles from "./styles.module.css";

export function HealthCard() {
  const { healthPromise, refresh, isRefreshing } = useHealthViewModel();
  const notify = useNotification();

  return (
    <section className={styles.card} aria-labelledby="health-heading">
      <div className={styles.header}>
        <h2 className={styles.title} id="health-heading">
          System status
        </h2>
        <button
          className={styles.button}
          type="button"
          onClick={refresh}
          disabled={isRefreshing}
        >
          Refresh
        </button>
      </div>
      <div role="status" aria-live="polite">
        <ErrorBoundary
          resetKeys={[healthPromise]}
          onError={() =>
            notify({
              type: NotificationType.Basic,
              key: "health-unavailable",
              content: {
                title: "System status unavailable",
                body: "We couldn't reach the Household Hub service.",
              },
              options: { isError: true },
            })
          }
          fallback={<p>Unable to check system status. Please try again.</p>}
        >
          <Suspense fallback={<p>Checking connection…</p>}>
            <HealthStatus promise={healthPromise} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </section>
  );
}
