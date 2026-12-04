import type { RequestHandler } from "express";
import { RequestContext } from "../http";

/** Must be registered before any middleware or route that reads `RequestContext.current`. */
export const currentRequest: RequestHandler = (request, response, next) => {
  RequestContext.run(request, response, next);
};
