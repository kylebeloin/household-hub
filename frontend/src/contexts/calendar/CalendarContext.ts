import { createContext } from "react";
import type { ICalendar } from "../../models";
import type { IResolved } from "../../utils/resource";
import type { CalendarStore } from "./useCalendarController";

export const CalendarStoreContext = createContext<CalendarStore | null>(null);

export const CalendarsContext = createContext<IResolved<ICalendar[]> | null>(
  null,
);
