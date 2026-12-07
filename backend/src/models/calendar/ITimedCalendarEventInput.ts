import type { ICalendarEventInputFields } from "./ICalendarEventInputFields";

export interface ITimedCalendarEventInput extends ICalendarEventInputFields {
  allDay: false;
  startsAt: string;
  endsAt: string;
}
