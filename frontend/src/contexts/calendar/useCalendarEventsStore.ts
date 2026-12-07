import { use } from "react";
import { CalendarEventsContext } from "./CalendarEventsContext";
import type { CalendarEventsStore } from "./useCalendarEventsController";

/** The occurrences resource and the event commands, without resolving it. */
export function useCalendarEventsStore(): CalendarEventsStore {
  const store = use(CalendarEventsContext);
  if (!store)
    throw new Error(
      "useCalendarEventsStore called outside CalendarEventsProvider",
    );
  return store;
}
