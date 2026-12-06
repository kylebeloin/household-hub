import { use } from "react";
import { HouseholdContext } from "./HouseholdContext";
import type { HouseholdStore } from "./useHouseholdController";

/** The household resource and its commands, without resolving it. */
export function useHouseholdStore(): HouseholdStore {
  const store = use(HouseholdContext);
  if (!store)
    throw new Error("useHouseholdStore called outside HouseholdProvider");
  return store;
}
