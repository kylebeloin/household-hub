import type { Request, RequestHandler } from "express";
import { RequestContext, HttpForbidden, HttpUnauthorized } from "../http";
import type { IAuthService } from "../services/auth";

function sessionToken(request: Request): string {
  const matches = (request.headers.cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("session="));
  return matches.length === 1 ? matches[0].slice("session=".length) : "";
}

export function requireAuth(auth: IAuthService): RequestHandler {
  return async (request, _response, next) => {
    const session = await auth.currentSession(sessionToken(request));
    if (!session) {
      next(new HttpUnauthorized());
      return;
    }
    RequestContext.current.session = session;
    next();
  };
}

export const requireAdmin: RequestHandler = (_request, _response, next) => {
  if (RequestContext.current.user.role !== "admin") {
    next(new HttpForbidden());
    return;
  }
  next();
};
