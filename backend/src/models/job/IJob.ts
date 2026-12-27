/** A claimed job; `attempts` already counts the current run. */
export interface IJob {
  id: string;
  kind: string;
  payload: unknown;
  attempts: number;
  maxAttempts: number;
  /** The `request.id` of the request that enqueued or retried the job. */
  correlationId?: string | null;
}
