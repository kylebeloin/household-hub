import type { IChoreOverview } from "../../services/chore";
import { useRequiredContext } from "../../utils/resource";
import { ChoreOverviewContext } from "./ChoreContext";

/** Every active chore and what is due. Use below `ResolveChoreOverview`. */
export function useChoreOverview(): IChoreOverview {
  return useRequiredContext(
    ChoreOverviewContext,
    "useChoreOverview",
    "ResolveChoreOverview",
  ).value;
}
