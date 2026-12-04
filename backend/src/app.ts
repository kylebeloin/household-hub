import { createServer, type Server } from "node:http";
import express, { type Request, type RequestHandler } from "express";
import { z } from "zod";
import type { IHealth } from "./models/health";
import type { IUser } from "./models/user";
import { sessionSeconds } from "./services/auth-service";

interface IHealthChecker {
  check(): Promise<IHealth>;
}

interface IAuthService {
  login(email: string, password: string): Promise<{ user: IUser; token: string } | null>;
  currentUser(token: string): Promise<IUser | null>;
}

const credentialsSchema = z.object({
  email: z.string().max(254),
  password: z.string().min(1).max(1024),
});

function basicCredentials(header: string | undefined): z.infer<typeof credentialsSchema> | null {
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(header ?? "");
  if (!match || match[1].length > 4096) return null;
  const bytes = Buffer.from(match[1], "base64");
  if (bytes.toString("base64") !== match[1]) return null;
  let decoded: string;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return null;
  const result = credentialsSchema.safeParse({ email: decoded.slice(0, separator), password: decoded.slice(separator + 1) });
  return result.success ? result.data : null;
}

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

export function createApp(healthService: IHealthChecker, auth?: IAuthService, cookieSecure = false): Server {
  const app = express();
  app.disable("x-powered-by");
  app.use((_request, response, next) => {
    response.set({ "cache-control": "no-store", "x-content-type-options": "nosniff" });
    next();
  });
  const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: cookieSecure, path: "/" };
  app.all("/api/health", async (request, response) => {
    if (request.method !== "GET") {
      response.set("allow", "GET").status(405).json({ error: "Method not allowed" });
      return;
    }
    const health = await healthService.check();
    response.status(health.status === "ok" ? 200 : 503).json(health);
  });
  if (auth) {
    app.all("/api/auth/login", async (request, response) => {
      if (request.method !== "POST") {
        response.set("allow", "POST").status(405).json({ error: "Method not allowed" });
        return;
      }
      const credentials = basicCredentials(request.get("authorization"));
      const result = credentials ? await auth.login(credentials.email, credentials.password) : null;
      if (!result) {
        response.status(401).json({ error: "Unauthorized" });
        return;
      }
      response.cookie("session", result.token, { ...cookieOptions, maxAge: sessionSeconds * 1000 });
      response.json(result.user);
    });
    app.all("/api/auth/me", (request, response, next) => {
      if (request.method !== "GET") {
        response.set("allow", "GET").status(405).json({ error: "Method not allowed" });
        return;
      }
      next();
    }, requireAuth(auth), (_request, response) => {
      response.json(response.locals.user);
    });
    app.all("/api/auth/logout", (request, response) => {
      if (request.method !== "POST") {
        response.set("allow", "POST").status(405).json({ error: "Method not allowed" });
        return;
      }
      response.clearCookie("session", cookieOptions).status(204).end();
    });
  }
  app.use((_request, response) => response.status(404).json({ error: "Not found" }));
  app.use((error: unknown, _request: Request, response: express.Response, next: express.NextFunction) => {
    void next;
    if (error) response.status(500).json({ error: "Internal server error" });
  });
  return createServer(app);
}
