import { use } from "react";
import type { IHouseholdData } from "../../services/household";
import { useHouseholdStore } from "./useHouseholdStore";

/** The household the signed-in user is in, or `null`. Suspends while it loads, so call it under a boundary. */
export function useHousehold(): IHouseholdData | null {
  const { promise } = useHouseholdStore();
  return use(promise);
}
