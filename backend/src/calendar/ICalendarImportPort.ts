import type { IImportedCalendar } from "./IImportedCalendar";
import type { IImportedEvent } from "./IImportedEvent";
import type { IImportPage } from "./IImportPage";

export interface ICalendarImportPort {
  listCalendars(pageToken?: string): Promise<IImportPage<IImportedCalendar>>;
  listEvents(
    calendarRemoteId: string,
    pageToken?: string,
  ): Promise<IImportPage<IImportedEvent>>;
}
