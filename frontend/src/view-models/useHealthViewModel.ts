import { HealthService } from "../services/health";
import { useResource } from "../utils/resource";

export function useHealthViewModel() {
  const { promise, refresh, isRefreshing } = useResource(
    HealthService.getHealth,
  );
  return { healthPromise: promise, refresh, isRefreshing };
}
