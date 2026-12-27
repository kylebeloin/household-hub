import { performance } from "node:perf_hooks";
import type { Request, RequestHandler } from "express";
import { RequestContext } from "../http";
import { isSuspicious, LogScope, roundMs, type ILogger } from "../logging";

const healthPath = "/api/health";

/** The matched route template, so events group by endpoint rather than by ID. */
function routeOf(request: Request): string | undefined {
  const path = (request.route as { path?: unknown } | undefined)?.path;
  return typeof path === "string" ? `${request.baseUrl}${path}` : undefined;
}

/**
 * Writes one canonical `http.request` event when the response closes, with
 * everything the request annotated onto its `LogScope` along the way.
 * Register directly after `currentRequest`.
 */
export function requestLog(logger: ILogger): RequestHandler {
  return (request, response, next) => {
    const started = performance.now();
    const context = RequestContext.current;
    const scope = LogScope.current;
    response.once("close", () => {
      const status = response.statusCode;
      const route = routeOf(request);
      const user = context.optionalSession?.user;
      const fields = {
        ...scope?.correlation,
        "http.request.method": request.method,
        ...(route ? { "http.route": route } : { "url.path": request.path }),
        "http.response.status_code": status,
        duration_ms: roundMs(performance.now() - started),
        ...(!response.writableFinished && { "client.aborted": true }),
        ...(user && {
          "app.user.id": user.id,
          "app.user.role": user.role,
          ...(user.householdId && { "app.household.id": user.householdId }),
        }),
        ...scope?.annotations,
      };
      if (status >= 500) logger.error("http.request", fields);
      else if (
        isSuspicious(scope?.annotations["security.event"]) ||
        status === 429
      )
        logger.warn("http.request", fields);
      else if (request.path === healthPath)
        logger.debug("http.request", fields);
      else logger.info("http.request", fields);
    });
    next();
  };
}
