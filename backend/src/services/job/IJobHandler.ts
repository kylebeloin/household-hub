import type { z } from "zod";

export interface IJobHandler<TPayload = unknown> {
  readonly kind: string;
  /** Validates the stored payload before `run`; a mismatch fails the job without retrying. */
  readonly payload: z.ZodType<TPayload>;
  /** Throw to retry with backoff, or throw `PermanentJobError` to stop retrying. */
  run(payload: TPayload, signal: AbortSignal): Promise<void>;
}
