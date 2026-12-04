import type { ErrorRequestHandler, RequestHandler } from "express";
import { HttpError, HttpErrors } from "../http";

export const securityHeaders: RequestHandler = (_request, response, next) => {
  response.set({
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  next();
};

export const notFound: RequestHandler = (_request, _response, next) => {
  next(HttpErrors.notFound());
};

/** Maps body-parser failures to client errors; anything unrecognised is a 500 with no detail. */
function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (typeof error === "object" && error !== null && "type" in error) {
    if (error.type === "entity.too.large") return HttpErrors.payloadTooLarge();
    if (error.type === "entity.parse.failed") return HttpErrors.badRequest();
  }
  return HttpErrors.internal();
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
