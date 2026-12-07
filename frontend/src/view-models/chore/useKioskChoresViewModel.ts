import { useDueChores, useDueChoresStore } from "../../contexts/chore";
import { useCurrentHousehold } from "../../contexts/household";
import { Temporal } from "../../utils/time";
import { dueChoreRows, namesOf } from "./choreDescriptions";

/** Chores due now, for the kiosk. */
export function useKioskChoresViewModel() {
  const due = useDueChores();
  const store = useDueChoresStore();
  const household = useCurrentHousehold();
  return {
    items: dueChoreRows(
      due,
      namesOf(household.members),
      Temporal.Now.plainDateISO(household.timezone),
    ),
    commands: store,
  };
}
