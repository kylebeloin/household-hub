import { createContext } from "react";
import type { CalendarStore } from "./useCalendarController";

export const CalendarContext = createContext<CalendarStore | null>(null);
