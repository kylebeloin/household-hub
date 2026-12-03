import { HealthService } from "../services/healthService";
import { useAsyncResource } from "./useAsyncResource";

export function useHealthViewModel() {
  const {
    data: health,
    state,
    refresh,
  } = useAsyncResource(HealthService.getHealth);
  return { health, state, refresh };
}
