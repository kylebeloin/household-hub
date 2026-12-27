import { HealthService } from "../services/health";
import { reportResourceFallback } from "../services/logging";
import { useResource } from "../utils/resource";

export function useHealthViewModel() {
  const { promise, refresh, isRefreshing } = useResource(
    HealthService.getHealth,
    { onFallback: (error) => reportResourceFallback("health", error) },
  );
  return { healthPromise: promise, refresh, isRefreshing };
}
