import type { Request } from "express";
import { Controller, Post } from "../../decorators";
import { RequestContext } from "../../http";
import type { ILogger, LogFields } from "../../logging";
import type { IAuthService } from "../../services/auth";
import { validateBody } from "../../middleware";
import { clientLogLimit } from "./clientLogLimit";
import { clientLogsSchema, type ClientLogsInput } from "./clientLogSchema";

const protectedFields = new Set([
  "event.name",
  "level",
  "service.name",
  "service.version",
  "request.id",
  "job.id",
  "timestamp",
  "source",
  "app.user.id",
  "app.user.role",
  "app.household.id",
]);
const sensitiveField =
  /password|token|cookie|authorization|email|address|url|body|secret|credential/i;
const sensitiveValue =
  /(?:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})|(?:https?:\/\/[^\s"'<>]+)/gi;
const credentialValue =
  /\b(password|token|secret|authorization|cookie|session)\s*[:=]\s*[^&\s,;]+|\b(?:Bearer|Basic)\s+[A-Z0-9._~+/-]+=*/gi;

function sessionToken(request: Request): string {
  const matches = (request.headers.cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("session="));
  return matches.length === 1 ? matches[0].slice("session=".length) : "";
}

function safeFields(
  fields: Record<string, string | number | boolean>,
): LogFields {
  return Object.fromEntries(
    Object.entries(fields)
      .filter(
        ([key]) =>
          !protectedFields.has(key) &&
          !sensitiveField.test(key) &&
          (key.startsWith("client.") ||
            key.startsWith("error.") ||
            key.startsWith("exception.") ||
            key.startsWith("resource.") ||
            key.startsWith("offline.") ||
            key.startsWith("household.") ||
            key === "app.version" ||
            key === "sw.version" ||
            key === "http.route" ||
            key === "http.response.status_code"),
      )
      .map(([key, value]) => [
        key,
        typeof value === "string"
          ? value
              .replace(sensitiveValue, "[redacted]")
              .replace(credentialValue, "[redacted]")
              .replace(/[\r\n]/g, " ")
              .slice(0, 1500)
          : value,
      ]),
  );
}

@Controller("/api/client-logs")
export class ClientLogsController {
  readonly limit = clientLogLimit();

  constructor(
    private readonly logger: ILogger,
    private readonly auth: IAuthService,
  ) {}

  @Post("", (controller: ClientLogsController) => [
    controller.limit,
    validateBody(clientLogsSchema),
  ])
  async ingest(request: Request): Promise<void> {
    const { entries } = RequestContext.current.validatedBody<ClientLogsInput>();
    const token = sessionToken(request);
    const [session] = token
      ? await Promise.all([this.auth.currentSession(token)])
      : [null];
    for (const entry of entries) {
      const fields: LogFields = {
        source: "web",
        ...safeFields(entry.fields),
        "client.timestamp": entry.timestamp,
        "client.count": entry.count,
        ...(session && { "app.user.id": session.user.id }),
      };
      this.logger[entry.level](entry.event, fields);
    }
  }
}
