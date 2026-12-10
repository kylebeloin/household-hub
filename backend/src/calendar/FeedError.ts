/** A feed that could not be read; the message is safe to show and never contains the address. */
export class FeedError extends Error {
  override readonly name = "FeedError";
}
