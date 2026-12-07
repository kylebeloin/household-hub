import { use } from "react";
import type { ICalendar } from "../../models";
import { useCalendarStore } from "./useCalendarStore";

/** The household's calendars. Suspends while they load, so call it under a boundary. */
export function useCalendars(): ICalendar[] {
  return use(useCalendarStore().promise);
}
