import { useRequiredContext } from "../../utils/resource";
import { ChoreOverviewStoreContext } from "./ChoreContext";
import type { ChoreOverviewStore } from "./useChoreOverviewController";

/** The chores page resource and its commands, without resolving it. */
export function useChoreOverviewStore(): ChoreOverviewStore {
  return useRequiredContext(
    ChoreOverviewStoreContext,
    "useChoreOverviewStore",
    "ChoreOverviewProvider",
  );
}
