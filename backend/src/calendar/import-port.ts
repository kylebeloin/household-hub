/** Provider-neutral, read-only calendar import boundary. Credentials stay in adapters. */
export interface ImportedCalendar {
  readonly remoteId: string;
  readonly name: string;
  readonly timezone: string;
}

export interface ImportedEvent {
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

export interface ImportPage<T> {
  readonly items: readonly T[];
  readonly nextPageToken?: string;
}

export interface CalendarImportPort {
  listCalendars(pageToken?: string): Promise<ImportPage<ImportedCalendar>>;
  listEvents(calendarRemoteId: string, pageToken?: string): Promise<ImportPage<ImportedEvent>>;
}
