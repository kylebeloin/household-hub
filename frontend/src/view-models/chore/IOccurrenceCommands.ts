/** What a due-chore row can do; both the chores page and the kiosk store provide it. */
export interface IOccurrenceCommands {
  isRefreshing: boolean;
  complete: (occurrenceId: string) => Promise<void>;
  skip: (occurrenceId: string) => Promise<void>;
  reopen: (occurrenceId: string) => Promise<void>;
}
