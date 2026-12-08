/** One thing to tick off on the home page, whatever kind it is. */
export interface ICheckItem {
  key: string;
  title: string;
  /** Rejects when it was not saved. */
  check: () => Promise<void>;
  /** Reverses `check`; rejects when it was not saved. */
  uncheck: () => Promise<void>;
}
