/** Why a feed could not be read; logged as `feed.error_kind` in place of the message. */
export const FeedErrorKind = {
  blockedAddress: "blocked_address",
  notFound: "dns_not_found",
  unreachable: "unreachable",
  timeout: "timeout",
  tooLarge: "too_large",
  httpStatus: "http_status",
  notHttps: "not_https",
  notCalendar: "not_icalendar",
  unparsable: "unparsable",
  tooManyEvents: "too_many_events",
} as const;

export type FeedErrorKind = (typeof FeedErrorKind)[keyof typeof FeedErrorKind];

/** A feed that could not be read; the message is safe to show and never contains the address. */
export class FeedError extends Error {
  override readonly name = "FeedError";

  constructor(
    message: string,
    readonly kind: FeedErrorKind,
    /** The remote server's status, for `http_status`. */
    readonly status?: number,
  ) {
    super(message);
  }
}
