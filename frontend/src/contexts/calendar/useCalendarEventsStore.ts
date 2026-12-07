import { useRequiredContext } from "../../utils/resource";
import { CalendarEventsStoreContext } from "./CalendarEventsContext";
import type { CalendarEventsStore } from "./useCalendarEventsController";

/** The occurrences resource and the event commands, without resolving it. */
export function useCalendarEventsStore(): CalendarEventsStore {
  return useRequiredContext(
    CalendarEventsStoreContext,
    "useCalendarEventsStore",
    "CalendarEventsProvider",
  );
}
