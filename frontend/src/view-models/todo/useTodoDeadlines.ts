import { useCurrentHousehold } from "../../contexts/household";
import { useSignedInUser } from "../../contexts/user";
import type { ITodoItem } from "../../models";
import { useNow } from "../../utils/time";
import { viewerTimeZone } from "../calendar/calendarTime";
import { deadlineLabel, isOverdue } from "./todoDeadline";

/** Deadlines as the viewer reads them, kept current as time passes. */
export function useTodoDeadlines() {
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const now = useNow(timeZone);
  return {
    timeZone,
    describe: (item: ITodoItem) => ({
      label: deadlineLabel(item, now),
      isOverdue: isOverdue(item, now),
    }),
  };
}
