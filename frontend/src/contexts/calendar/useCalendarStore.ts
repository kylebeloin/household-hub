import { useRequiredContext } from "../../utils/resource";
import { CalendarStoreContext } from "./CalendarContext";
import type { CalendarStore } from "./useCalendarController";

/** The calendars resource and its commands, without resolving it. */
export function useCalendarStore(): CalendarStore {
  return useRequiredContext(
    CalendarStoreContext,
    "useCalendarStore",
    "CalendarProvider",
  );
}
