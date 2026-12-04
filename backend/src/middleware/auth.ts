import type { Request, RequestHandler } from "express";
import type { IUser } from "../models/user";
import type { IAuthService } from "../types";

function sessionToken(request: Request): string {
  const matches = (request.headers.cookie ?? "").split(";")
    .map((part) => part.trim()).filter((part) => part.startsWith("session="));
  return matches.length === 1 ? matches[0].slice("session=".length) : "";
}

export function requireAuth(auth: IAuthService): RequestHandler {
  return async (request, response, next) => {
    const user = await auth.currentUser(sessionToken(request));
    if (!user) {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }
    response.locals.user = user;
    next();
  };
}

export const requireAdmin: RequestHandler = (_request, response, next) => {
  const user = response.locals.user as IUser | undefined;
  if (!user) {
    response.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (user.role !== "admin") {
    response.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
};
