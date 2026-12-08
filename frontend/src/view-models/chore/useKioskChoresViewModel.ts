import { useDueChores, useDueChoresStore } from "../../contexts/chore";
import { useCurrentHousehold } from "../../contexts/household";
import { Temporal } from "../../utils/time";
import { dueChoreRows } from "./choreDescriptions";

/** Chores due now, overdue first, for the kiosk; `personId` narrows them to that member's and anyone's. */
export function useKioskChoresViewModel(personId: string | null) {
  const due = useDueChores();
  const store = useDueChoresStore();
  const household = useCurrentHousehold();
  const rows = dueChoreRows(
    due,
    household.members,
    Temporal.Now.plainDateISO(household.timezone),
  );
  return {
    items: rows
      .filter(
        (row) => !personId || !row.assignee || row.assignee.id === personId,
      )
      .sort((a, b) => Number(b.isOverdue) - Number(a.isOverdue)),
    commands: store,
  };
}
