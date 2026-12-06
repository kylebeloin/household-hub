/** Wording a form shows for each way a submission can end. */
export interface IFormMessages {
  /** Status text after a successful action that returns no message of its own. */
  success?: string;
  failed: {
    /** Dedupes the toast: a repeat replaces the earlier one. */
    key: string;
    title: string;
    body: string;
    /** Inline text beside the form. */
    error: string;
  };
  /** Defaults to a generic "content changed" notice. */
  stale?: { key: string; title: string; body: string };
}
