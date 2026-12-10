interface IImportedEventFields {
  /** Stable across syncs: the UID, plus the original start for an instance of a series. */
  readonly remoteId: string;
  readonly title: string;
  readonly location: string | null;
}

export interface ITimedImportedEvent extends IImportedEventFields {
  readonly allDay: false;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

export interface IAllDayImportedEvent extends IImportedEventFields {
  readonly allDay: true;
  /** `YYYY-MM-DD`. */
  readonly startDate: string;
  /** `YYYY-MM-DD`, exclusive. */
  readonly endDate: string;
}

/** One concrete occurrence; series are expanded before they reach the app. */
export type IImportedEvent = ITimedImportedEvent | IAllDayImportedEvent;
