import type { ICalendar } from "../../models";
import { useRequiredContext } from "../../utils/resource";
import { CalendarsContext } from "./CalendarContext";

/** The household's calendars. Use below `ResolveCalendars`. */
export function useCalendars(): ICalendar[] {
  return useRequiredContext(
    CalendarsContext,
    "useCalendars",
    "ResolveCalendars",
  ).value;
}
