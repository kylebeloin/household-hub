import { createContext } from "react";
import type { CalendarEventsStore } from "./useCalendarEventsController";

export const CalendarEventsContext = createContext<CalendarEventsStore | null>(
  null,
);
