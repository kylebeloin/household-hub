import { useId } from "react";
import { useSignedInUser } from "../../../contexts/user";
import { pageRefreshMs } from "../../../utils/resource";
import { jobFilters, useJobDashboardViewModel } from "../../../view-models/job";
import { ResourceBoundary } from "../../errors/ResourceBoundary";
import { PageTitle } from "../../navigation/PageTitle";
import { Tabs } from "../../navigation/Tabs";
import { JobOverview } from "../JobOverview";
import { JobOverviewFallback } from "../JobOverview/Fallback";
import styles from "./styles.module.css";

function Dashboard() {
  const vm = useJobDashboardViewModel();
  const idPrefix = useId();
  const panelId = `${idPrefix}-panel`;
  return (
    <>
      <Tabs
        label="Job status"
        tabs={jobFilters}
        idPrefix={idPrefix}
        panelId={panelId}
        value={vm.filter}
        onChange={vm.changeFilter}
      />
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-${vm.filter}`}
        className={vm.isUpdating ? styles.updating : styles.panel}
      >
        <ResourceBoundary
          store={vm.store}
          fallback={<JobOverviewFallback />}
          failure="Unable to load jobs."
          notification={{
            key: "jobs-unavailable",
            message: "We couldn't load background jobs. Please try again.",
          }}
          refreshEvery={pageRefreshMs}
        >
          <JobOverview
            promise={vm.store.promise}
            onRetry={vm.retry}
            retryDisabled={vm.isRetrying}
          />
        </ResourceBoundary>
      </div>
    </>
  );
}

/** Background jobs for admins; other users are told it is not for them. */
export function JobDashboard() {
  const user = useSignedInUser();
  return (
    <div className={styles.container}>
      <PageTitle>Background jobs</PageTitle>
      {user.role === "admin" ? (
        <Dashboard />
      ) : (
        <p>Only admins can see background jobs.</p>
      )}
    </div>
  );
}
