import type { ErrorRequestHandler, RequestHandler } from "express";

export const securityHeaders: RequestHandler = (_request, response, next) => {
  response.set({ "cache-control": "no-store", "x-content-type-options": "nosniff" });
  next();
};

export const notFound: RequestHandler = (_request, response) => {
  response.status(404).json({ error: "Not found" });
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  void next;
  if (typeof error === "object" && error !== null && "type" in error &&
      (error.type === "entity.parse.failed" || error.type === "entity.too.large")) {
    response.status(error.type === "entity.too.large" ? 413 : 400).json({ error: "Invalid request" });
    return;
  }
  if (error) response.status(500).json({ error: "Internal server error" });
};
