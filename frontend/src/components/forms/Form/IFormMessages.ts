/** Wording a form shows for each way a submission can end. */
export interface IFormMessages {
  /** Status text after a successful action that returns no message of its own. */
  success?: string;
  failed: {
    /** Dedupes the notification: a repeat replaces the earlier one. */
    key: string;
    /** Shown inline beside the form and as an error notification. */
    message: string;
  };
  /** Defaults to a generic "content changed" notice. */
  stale?: { key: string; message: string };
}
