/** One thing to tick off in a checklist, whatever kind it is. */
export interface ICheckItem {
  key: string;
  title: string;
  metadata?: string;
  /** Omit for a checklist that removes completed rows. */
  isChecked?: boolean;
  isRefreshing?: boolean;
  /** Draws the metadata as a warning. */
  isOverdue?: boolean;
  /** Rejects when it was not saved. */
  check: () => Promise<void>;
  /** Reverses `check`; rejects when it was not saved. */
  uncheck: () => Promise<void>;
}
