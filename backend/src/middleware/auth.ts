import type { Request, RequestHandler } from "express";
import { currentUser, HttpErrors, setCurrentUser } from "../http";
import type { IAuthService } from "../types";

function sessionToken(request: Request): string {
  const matches = (request.headers.cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("session="));
  return matches.length === 1 ? matches[0].slice("session=".length) : "";
}

export function requireAuth(auth: IAuthService): RequestHandler {
  return async (request, response, next) => {
    const user = await auth.currentUser(sessionToken(request));
    if (!user) {
      next(HttpErrors.unauthorized());
      return;
    }
    setCurrentUser(response, user);
    next();
  };
}

export const requireAdmin: RequestHandler = (_request, response, next) => {
  if (currentUser(response).role !== "admin") {
    next(HttpErrors.forbidden());
    return;
  }
  next();
};
