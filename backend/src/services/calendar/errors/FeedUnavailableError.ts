import { UnprocessableError } from "../../../errors";

/** The feed could not be fetched or read; the message says why without the address. */
export class FeedUnavailableError extends UnprocessableError {
  constructor(message: string) {
    super(message, "FEED_UNAVAILABLE");
  }
}
