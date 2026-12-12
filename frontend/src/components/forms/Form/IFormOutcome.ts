/** What an action returns when it ends without throwing. Nothing means plain success. */
export interface IFormOutcome {
  /** Status text for this success, instead of `messages.success`. */
  message?: string;
  /** An expected rejection, such as wrong credentials: shown inline with no toast. */
  error?: string;
  skipped?: boolean;
}
