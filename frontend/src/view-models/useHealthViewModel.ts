import { HealthService } from "../services/healthService";
import { useResource } from "./useResource";

export function useHealthViewModel() {
  const { promise, refresh, isRefreshing } = useResource(
    HealthService.getHealth,
  );
  return { healthPromise: promise, refresh, isRefreshing };
}
