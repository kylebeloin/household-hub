import type { IDueChore } from "../../models";
import { useRequiredContext } from "../../utils/resource";
import { DueChoresContext } from "./ChoreContext";

/** Chores due today or overdue. Use below `ResolveDueChores`. */
export function useDueChores(): IDueChore[] {
  return useRequiredContext(
    DueChoresContext,
    "useDueChores",
    "ResolveDueChores",
  ).value;
}
