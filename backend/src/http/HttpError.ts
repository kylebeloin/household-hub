export const HttpStatus = {
  Ok: 200,
  Created: 201,
  NoContent: 204,
  ServiceUnavailable: 503,
} as const;

export interface IHttpErrorOptions {
  /** Machine-readable value the client can branch on. */
  code?: string;
  headers?: Record<string, string>;
}

/** Thrown or passed to `next` anywhere; `errorHandler` is the only place that turns it into a response. */
export class HttpError extends Error {
  readonly code?: string;
  readonly headers: Record<string, string>;

  constructor(
    readonly status: number,
    message: string,
    options: IHttpErrorOptions = {},
  ) {
    super(message);
    this.name = "HttpError";
    this.code = options.code;
    this.headers = options.headers ?? {};
  }
}

export const HttpErrors = {
  badRequest: (message = "Invalid request") => new HttpError(400, message),
  unauthorized: (message = "Unauthorized") => new HttpError(401, message),
  forbidden: (message = "Forbidden") => new HttpError(403, message),
  notFound: (message = "Not found") => new HttpError(404, message),
  methodNotAllowed: (allowed: string[]) =>
    new HttpError(405, "Method not allowed", {
      headers: { allow: allowed.join(", ") },
    }),
  conflict: (message = "Conflict", code?: string) =>
    new HttpError(409, message, { code }),
  payloadTooLarge: (message = "Invalid request") => new HttpError(413, message),
  internal: (message = "Internal server error") => new HttpError(500, message),
} as const;
