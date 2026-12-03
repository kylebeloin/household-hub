/** Provider-neutral, read-only calendar import boundary. Credentials stay in adapters. */
export interface IImportedCalendar {
  readonly remoteId: string;
  readonly name: string;
  readonly timezone: string;
}

export interface IImportedEvent {
  readonly remoteId: string;
  readonly calendarRemoteId: string;
  readonly title: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timezone: string;
  readonly allDay: boolean;
  readonly location?: string;
  readonly recurrenceRule?: string;
}

export interface IImportPage<T> {
  readonly items: readonly T[];
  readonly nextPageToken?: string;
}

export interface ICalendarImportPort {
  listCalendars(pageToken?: string): Promise<IImportPage<IImportedCalendar>>;
  listEvents(
    calendarRemoteId: string,
    pageToken?: string,
  ): Promise<IImportPage<IImportedEvent>>;
}
