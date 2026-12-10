/** A job failure that retrying cannot fix. */
export class PermanentJobError extends Error {
  override readonly name = "PermanentJobError";
}
