import { randomUUID } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { RequestContext } from "../http";
import { LogScope } from "../logging";

const requestIdPattern = /^[A-Za-z0-9-]{8,64}$/;

/** An upstream ID is used only from a trusted proxy (which sets it), never from the client. */
function requestIdFor(request: Request): string {
  const upstream = request.get("x-request-id");
  return request.app.get("trust proxy") &&
    upstream &&
    requestIdPattern.test(upstream)
    ? upstream
    : randomUUID();
}

/** Must be registered before any middleware or route that reads `RequestContext.current` or logs. */
export const currentRequest: RequestHandler = (request, response, next) => {
  const requestId = requestIdFor(request);
  response.set("x-request-id", requestId);
  LogScope.run({ "request.id": requestId }, () =>
    RequestContext.run(request, response, requestId, next),
  );
};
