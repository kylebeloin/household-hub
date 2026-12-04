import { createServer, type Server } from "node:http";
import express, { type Request, type RequestHandler } from "express";
import { z } from "zod";
import type { IHealth } from "./models/health";
import type { IUser } from "./models/user";
import type { HouseholdResult } from "./repositories/household-repository";
import { sessionSeconds } from "./services/auth-service";
import { householdInputSchema, householdMemberInputSchema, householdUpdateSchema, type HouseholdService } from "./services/household-service";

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

const expectedHouseholdSchema = z.uuid().optional();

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

function respond<T>(response: express.Response, result: HouseholdResult<T>, success: number): void {
  if (result.error) {
    if (result.error === "stale-household") {
      response.status(409).json({ error: "Household changed", code: "HOUSEHOLD_CONTEXT_CHANGED" });
      return;
    }
    const statuses = { forbidden: 403, "not-found": 404, conflict: 409 } as const;
    const messages = { forbidden: "Forbidden", "not-found": "Not found", conflict: "Conflict" } as const;
    response.status(statuses[result.error]).json({ error: messages[result.error] });
  } else if (success === 204) {
    response.status(204).end();
  } else {
    response.status(success).json(result.value);
  }
}

export function createApp(
  healthService: IHealthChecker, auth?: IAuthService, cookieSecure = false,
  households?: Pick<HouseholdService, "get" | "listMembers" | "create" | "update" | "delete" | "addMember">,
): Server {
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
    if (households) {
      app.all("/api/household", (request, response, next) => {
        if (!["GET", "POST", "PATCH", "DELETE"].includes(request.method)) {
          response.set("allow", "GET, POST, PATCH, DELETE").status(405).json({ error: "Method not allowed" });
          return;
        }
        next();
      }, requireAuth(auth), express.json({ limit: "16kb" }), async (request, response) => {
        const actorId = (response.locals.user as IUser).id;
        if (request.method === "GET") return respond(response, await households.get(actorId), 200);
        const expected = expectedHouseholdSchema.safeParse(request.method === "POST" ? undefined : request.get("x-household-id"));
        if (!expected.success) {
          response.status(400).json({ error: "Invalid request" });
          return;
        }
        if (request.method === "DELETE") return respond(response, await households.delete(actorId, expected.data), 204);
        const parsed = (request.method === "POST" ? householdInputSchema : householdUpdateSchema).safeParse(request.body);
        if (!parsed.success) {
          response.status(400).json({ error: "Invalid request" });
          return;
        }
        if (request.method === "POST") {
          const created = householdInputSchema.parse(parsed.data);
          return respond(response, await households.create(actorId, created), 201);
        }
        respond(response, await households.update(actorId, parsed.data, expected.data), 200);
      });
      app.all("/api/household/members", (request, response, next) => {
        if (!["GET", "POST"].includes(request.method)) {
          response.set("allow", "GET, POST").status(405).json({ error: "Method not allowed" });
          return;
        }
        next();
      }, requireAuth(auth), express.json({ limit: "16kb" }), async (request, response) => {
        const actorId = (response.locals.user as IUser).id;
        const expected = expectedHouseholdSchema.safeParse(request.get("x-household-id"));
        if (!expected.success) {
          response.status(400).json({ error: "Invalid request" });
          return;
        }
        if (request.method === "GET") return respond(response, await households.listMembers(actorId, expected.data), 200);
        const parsed = householdMemberInputSchema.safeParse(request.body);
        if (!parsed.success) {
          response.status(400).json({ error: "Invalid request" });
          return;
        }
        respond(response, await households.addMember(actorId, parsed.data, expected.data), 201);
      });
    }
  }
  app.use((_request, response) => response.status(404).json({ error: "Not found" }));
  app.use((error: unknown, _request: Request, response: express.Response, next: express.NextFunction) => {
    void next;
    if (typeof error === "object" && error !== null && "type" in error &&
        (error.type === "entity.parse.failed" || error.type === "entity.too.large")) {
      response.status(error.type === "entity.too.large" ? 413 : 400).json({ error: "Invalid request" });
      return;
    }
    if (error) response.status(500).json({ error: "Internal server error" });
  });
  return createServer(app);
}
