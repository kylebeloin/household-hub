import type { ICalendarEventInputFields } from "./ICalendarEventInputFields";

export interface IAllDayCalendarEventInput extends ICalendarEventInputFields {
  allDay: true;
  startDate: string;
  endDate: string;
}
