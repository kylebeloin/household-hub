import { useRequiredContext } from "../../utils/resource";
import { DueChoresStoreContext } from "./ChoreContext";
import type { DueChoresStore } from "./useDueChoresController";

/** The due-chores resource and its commands, without resolving it. */
export function useDueChoresStore(): DueChoresStore {
  return useRequiredContext(
    DueChoresStoreContext,
    "useDueChoresStore",
    "DueChoresProvider",
  );
}
