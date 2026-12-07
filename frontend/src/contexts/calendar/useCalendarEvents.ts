import { use } from "react";
import type { CalendarEventOccurrence } from "../../models";
import { useCalendarEventsStore } from "./useCalendarEventsStore";

/** Occurrences in the provider's range. Suspends while they load, so call it under a boundary. */
export function useCalendarEvents(): CalendarEventOccurrence[] {
  return use(useCalendarEventsStore().promise);
}
