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
