import { createContext } from "react";
import type { CalendarEventOccurrence } from "../../models";
import type { IResolved } from "../../utils/resource";
import type { CalendarEventsStore } from "./useCalendarEventsController";

export const CalendarEventsStoreContext =
  createContext<CalendarEventsStore | null>(null);

export const CalendarEventsContext = createContext<IResolved<
  CalendarEventOccurrence[]
> | null>(null);
