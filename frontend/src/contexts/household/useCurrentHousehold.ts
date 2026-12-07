import type { IHouseholdData } from "../../services/household";
import { useRequiredContext } from "../../utils/resource";
import { CurrentHouseholdContext } from "./CurrentHouseholdContext";

/** The user's household, never `null` and never suspending. Use below `HouseholdScope`. */
export function useCurrentHousehold(): IHouseholdData {
  return useRequiredContext(
    CurrentHouseholdContext,
    "useCurrentHousehold",
    "HouseholdScope",
  );
}
