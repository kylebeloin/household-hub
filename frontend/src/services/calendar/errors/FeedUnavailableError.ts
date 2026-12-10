/** The calendar feed could not be read; the message says why and is safe to show. */
export class FeedUnavailableError extends Error {
  override readonly name = "FeedUnavailableError";
}
