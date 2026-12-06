import type { PropsWithChildren } from "react";
import { HouseholdContext } from "./HouseholdContext";
import { useHouseholdController } from "./useHouseholdController";

/** Mount under a signed-in user, keyed by user id so another user never sees this household. */
export function HouseholdProvider({ children }: PropsWithChildren) {
  const store = useHouseholdController();
  return <HouseholdContext value={store}>{children}</HouseholdContext>;
}
