/** Provider-neutral, read-only calendar import boundary. Credentials stay in adapters. */
export interface IImportedCalendar {
  readonly remoteId: string;
  readonly name: string;
  readonly timezone: string;
}
