export interface INewJob {
  kind: string;
  payload?: unknown;
  /** Defaults to now. */
  runAt?: Date;
  /** A second job with the same key is ignored, so repeated enqueues are safe. */
  dedupeKey?: string;
  maxAttempts?: number;
}
