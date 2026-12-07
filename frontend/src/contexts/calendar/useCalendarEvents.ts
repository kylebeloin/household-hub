import type { CalendarEventOccurrence } from "../../models";
import { useRequiredContext } from "../../utils/resource";
import { CalendarEventsContext } from "./CalendarEventsContext";

/** Occurrences in the provider's range. Use below `ResolveCalendarEvents`. */
export function useCalendarEvents(): CalendarEventOccurrence[] {
  return useRequiredContext(
    CalendarEventsContext,
    "useCalendarEvents",
    "ResolveCalendarEvents",
  ).value;
}
