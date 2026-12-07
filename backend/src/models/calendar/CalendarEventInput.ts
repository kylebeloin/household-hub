import type { IAllDayCalendarEventInput } from "./IAllDayCalendarEventInput";
import type { ITimedCalendarEventInput } from "./ITimedCalendarEventInput";

export type CalendarEventInput =
  ITimedCalendarEventInput | IAllDayCalendarEventInput;
