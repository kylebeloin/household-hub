import type { ErrorRequestHandler, RequestHandler } from "express";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
} from "../errors";
import {
  HttpBadRequest,
  HttpConflict,
  HttpError,
  HttpForbidden,
  HttpInternalServerError,
  HttpNotFound,
  HttpPayloadTooLarge,
  HttpUnprocessableEntity,
} from "../http";

export const securityHeaders: RequestHandler = (_request, response, next) => {
  response.set({
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  next();
};

export const notFound: RequestHandler = (_request, _response, next) => {
  next(new HttpNotFound());
};

/** Maps domain errors and body-parser failures to client errors; anything unrecognised is a 500 with no detail. */
function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof NotFoundError) return new HttpNotFound(error.message);
  if (error instanceof ForbiddenError) return new HttpForbidden(error.message);
  if (error instanceof ConflictError) {
    return new HttpConflict(error.message, error.code);
  }
  if (error instanceof UnprocessableError) {
    return new HttpUnprocessableEntity(error.message, error.code);
  }
  if (typeof error === "object" && error !== null && "type" in error) {
    if (error.type === "entity.too.large") return new HttpPayloadTooLarge();
    if (error.type === "entity.parse.failed") return new HttpBadRequest();
  }
  return new HttpInternalServerError();
}

export const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  next,
) => {
  void next;
  const { status, message, code, headers } = toHttpError(error);
  response
    .set(headers)
    .status(status)
    .json({ error: message, ...(code && { code }) });
};
