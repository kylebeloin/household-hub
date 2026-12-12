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
    this.name = new.target.name;
    this.code = options.code;
    this.headers = options.headers ?? {};
  }
}

export class HttpBadRequest extends HttpError {
  constructor(message = "Invalid request") {
    super(400, message);
  }
}

export class HttpUnauthorized extends HttpError {
  constructor(message = "Unauthorized", code?: string) {
    super(401, message, { code });
  }
}

export class HttpForbidden extends HttpError {
  constructor(message = "Forbidden") {
    super(403, message);
  }
}

export class HttpNotFound extends HttpError {
  constructor(message = "Not found") {
    super(404, message);
  }
}

export class HttpMethodNotAllowed extends HttpError {
  constructor(allowed: string[]) {
    super(405, "Method not allowed", {
      headers: { allow: allowed.join(", ") },
    });
  }
}

export class HttpConflict extends HttpError {
  constructor(message = "Conflict", code?: string) {
    super(409, message, { code });
  }
}

export class HttpPayloadTooLarge extends HttpError {
  constructor(message = "Invalid request") {
    super(413, message);
  }
}

export class HttpUnprocessableEntity extends HttpError {
  constructor(message = "Unprocessable entity", code?: string) {
    super(422, message, { code });
  }
}

export class HttpTooManyRequests extends HttpError {
  constructor(retryAfterSeconds: number) {
    super(429, "Too many requests", {
      headers: { "retry-after": String(retryAfterSeconds) },
    });
  }
}

export class HttpInternalServerError extends HttpError {
  constructor(message = "Internal server error") {
    super(500, message);
  }
}
