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
import {
  exceptionFields,
  LogScope,
  recordSecurityEvent,
  SecurityEvent,
} from "../logging";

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

function errorTypeOf(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    if ("type" in error && typeof error.type === "string") return error.type;
    if (error instanceof Error) return error.constructor.name;
  }
  return typeof error;
}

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
  const httpError = toHttpError(error);
  const { status, message, code, headers } = httpError;
  // The request's canonical event carries the error; 500s also carry the stack.
  LogScope.annotate({
    "error.type": errorTypeOf(error),
    ...(code && { "error.code": code }),
    ...(status >= 500 && exceptionFields(error)),
  });
  if (
    httpError instanceof HttpForbidden &&
    !LogScope.current?.annotations["security.event"]
  ) {
    recordSecurityEvent(SecurityEvent.authzFail);
  }
  response
    .set(headers)
    .status(status)
    .json({ error: message, ...(code && { code }) });
};
