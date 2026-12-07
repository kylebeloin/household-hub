import type { IAllDayCalendarEvent } from "./IAllDayCalendarEvent";
import type { ITimedCalendarEvent } from "./ITimedCalendarEvent";

export type CalendarEvent = ITimedCalendarEvent | IAllDayCalendarEvent;
