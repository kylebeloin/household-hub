import { useHealthViewModel } from "../../../view-models/useHealthViewModel";
import { Button } from "../../actions/Button";
import { ResourceBoundary } from "../../errors/ResourceBoundary";
import { HealthStatus } from "../HealthStatus";
import { HealthStatusFallback } from "../HealthStatus/Fallback";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

export function HealthCard() {
  const { healthPromise, refresh, isRefreshing } = useHealthViewModel();

  return (
    <Card className={styles.card} aria-labelledby="health-heading">
      <div className={styles.header}>
        <h2 className={styles.title} id="health-heading">
          System status
        </h2>
        <Button
          className={styles.button}
          type="button"
          onClick={refresh}
          disabled={isRefreshing}
        >
          Refresh
        </Button>
      </div>
      <div aria-live="polite">
        <ResourceBoundary
          store={{ promise: healthPromise, refresh, isRefreshing }}
          fallback={<HealthStatusFallback />}
          failure="Unable to check system status."
          notification={{
            key: "health-unavailable",
            message: "We couldn't reach the Household Hub service.",
          }}
        >
          <HealthStatus promise={healthPromise} />
        </ResourceBoundary>
      </div>
    </Card>
  );
}
