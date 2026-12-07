import { use } from "react";
import { CalendarContext } from "./CalendarContext";
import type { CalendarStore } from "./useCalendarController";

/** The calendars resource, without resolving it. */
export function useCalendarStore(): CalendarStore {
  const store = use(CalendarContext);
  if (!store)
    throw new Error("useCalendarStore called outside CalendarProvider");
  return store;
}
