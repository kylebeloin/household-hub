import { HouseholdService } from "../services/householdService";
import { useResource } from "./useResource";

export function useHouseholdViewModel() {
  const { promise, refresh, isRefreshing } = useResource(
    HouseholdService.getHousehold,
  );
  return {
    householdPromise: promise,
    refresh,
    isRefreshing,
    create: HouseholdService.create,
    update: HouseholdService.update,
    addMember: HouseholdService.addMember,
    deleteHousehold: HouseholdService.delete,
  };
}
