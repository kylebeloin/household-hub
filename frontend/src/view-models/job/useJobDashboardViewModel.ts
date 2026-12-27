import { useEffect, useEffectEvent, useState, useTransition } from "react";
import { useUserStore } from "../../contexts/user";
import type { IJobRecord, IJobSummary } from "../../models";
import { JobService } from "../../services/job";
import { reportResourceFallback } from "../../services/logging";
import { SessionExpiredError } from "../../services/errors";
import { useResource } from "../../utils/resource";
import { useSubmission } from "../useSubmission";
import type { JobFilter } from "./jobDescriptions";

export interface IJobDashboard {
  summary: IJobSummary;
  jobs: IJobRecord[];
}

type DashboardLoader = (signal: AbortSignal) => Promise<IJobDashboard>;

// One stable loader per filter, so useResource can share and remember its requests.
const loaders = new Map<JobFilter, DashboardLoader>();

function loaderFor(filter: JobFilter): DashboardLoader {
  let load = loaders.get(filter);
  if (!load) {
    const status = filter === "all" ? undefined : filter;
    load = async (signal) => {
      const [summary, jobs] = await Promise.all([
        JobService.summary(signal),
        JobService.list(status, signal),
      ]);
      return { summary, jobs };
    };
    loaders.set(filter, load);
  }
  return load;
}

/** The admin jobs dashboard: counts, a filtered list and retrying failed jobs. */
export function useJobDashboardViewModel() {
  const { refresh: refreshUser } = useUserStore();
  function onSessionError(error: unknown) {
    if (error instanceof SessionExpiredError) refreshUser();
  }
  const [filter, setFilter] = useState<JobFilter>("all");
  const [isFiltering, startTransition] = useTransition();
  const { promise, refresh, isRefreshing } = useResource(loaderFor(filter), {
    onRefreshError: onSessionError,
    onFallback: (error) => reportResourceFallback("job_dashboard", error),
  });
  const onLoadError = useEffectEvent(onSessionError);
  useEffect(() => {
    promise.catch((error: unknown) => onLoadError(error));
  }, [promise]);
  const { isPending, submit } = useSubmission<IJobRecord>();

  /** Resolves to an error message, or `null` when it succeeded or did not run. */
  async function retry(id: string): Promise<string | null> {
    const result = await submit(() => JobService.retry(id));
    if (!result) return null;
    if (result[1]) {
      onSessionError(result[1]);
      return "We couldn't retry this job. Please try again.";
    }
    refresh();
    return null;
  }

  return {
    filter,
    changeFilter: (next: JobFilter) => startTransition(() => setFilter(next)),
    store: { promise, refresh, isRefreshing },
    isUpdating: isFiltering || isRefreshing,
    isRetrying: isPending,
    retry,
  };
}
