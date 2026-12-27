import type { IClientLogEntry } from "./IClientLogEntry";
import type { LogFields } from "./LogFields";
import { LogLevel, type LogLevel as TLogLevel } from "./LogLevel";
import { sendClientLogs, type ClientLogTransport } from "./sendClientLogs";
import { routeTemplate } from "./routeTemplate";
import { tryCatch } from "../../utils/tryCatch";

const maxEntries = 50;
const maxReportsPerMinute = 30;
const flushAt = 10;
const flushEveryMs = 10_000;
const redacted = "[redacted]";
const sensitiveField =
  /password|token|cookie|authorization|email|address|url|body|secret|credential/i;
const sensitiveValue =
  /(?:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})|(?:https?:\/\/[^\s"'<>]+)/gi;
const credentialValue =
  /\b(password|token|secret|authorization|cookie|session)\s*[:=]\s*[^&\s,;]+|\b(?:Bearer|Basic)\s+[A-Z0-9._~+/-]+=*/gi;

function safeValue(value: string): string {
  return value
    .replace(sensitiveValue, redacted)
    .replace(credentialValue, redacted)
    .replace(/[\r\n]/g, " ")
    .slice(0, 1500);
}

function browserFamily(userAgent: string): string {
  if (/edg\//i.test(userAgent)) return "edge";
  if (/firefox\//i.test(userAgent)) return "firefox";
  if (/chrome\//i.test(userAgent)) return "chrome";
  if (/safari\//i.test(userAgent)) return "safari";
  return "other";
}

function safeFields(
  fields: LogFields,
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  let budget = 3000;
  for (const [key, value] of Object.entries(fields).slice(0, 30)) {
    if (
      budget <= 0 ||
      (typeof value !== "string" &&
        typeof value !== "number" &&
        typeof value !== "boolean") ||
      (typeof value === "number" && !Number.isFinite(value))
    )
      continue;
    const safe = sensitiveField.test(key)
      ? redacted
      : typeof value === "string"
        ? safeValue(value).slice(0, budget)
        : value;
    result[key.slice(0, 80)] = safe;
    budget -= typeof safe === "string" ? safe.length : 24;
  }
  return result;
}

/** Browser logger with bounded buffering, deduplication and offline retry. */
export class LogService {
  static readonly instance = new LogService();

  private readonly buffer: IClientLogEntry[] = [];
  private readonly recent = new Map<string, number>();
  private readonly tabId =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  private lastRequestId: string | undefined;
  private serviceWorkerVersion: string | undefined;
  private minuteStartedAt = Date.now();
  private minuteReportCount = 0;
  private started = false;

  constructor(
    private readonly transport: ClientLogTransport = sendClientLogs,
  ) {}

  start(): void {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    window.addEventListener("online", this.flushOnOnline);
    window.addEventListener("pagehide", this.flushOnHide);
    document.addEventListener("visibilitychange", this.flushWhenHidden);
    navigator.serviceWorker?.addEventListener("message", this.onWorkerMessage);
    setInterval(() => void this.flush(), flushEveryMs);
  }

  debug(event: string, fields: LogFields = {}): void {
    this.write(LogLevel.debug, event, fields);
  }

  info(event: string, fields: LogFields = {}): string {
    return this.write(LogLevel.info, event, fields);
  }

  warn(event: string, fields: LogFields = {}): string {
    return this.write(LogLevel.warn, event, fields);
  }

  error(event: string, fields: LogFields = {}): string {
    return this.write(LogLevel.error, event, fields);
  }

  get reference(): string {
    return this.lastRequestId?.slice(0, 8) ?? this.tabId.slice(0, 8);
  }

  setRequestId(requestId: string | null): void {
    if (requestId && /^[A-Za-z0-9-]{8,64}$/.test(requestId))
      this.lastRequestId = requestId;
  }

  async flush(beacon = false): Promise<void> {
    if (
      !this.buffer.length ||
      typeof navigator === "undefined" ||
      !navigator.onLine
    )
      return;
    const batch: IClientLogEntry[] = [];
    let size = 0;
    while (batch.length < 20 && this.buffer.length) {
      const next = this.buffer[0];
      const nextSize = new TextEncoder().encode(
        JSON.stringify(next),
      ).byteLength;
      if (batch.length && size + nextSize > 12_000) break;
      this.buffer.shift();
      batch.push(next);
      size += nextSize;
    }
    const [delivered, error] = await tryCatch(() =>
      this.transport(batch, { beacon }),
    );
    if (error && this.isDevelopment())
      console.warn("[client_log_delivery_failed]", {
        "error.type": error.name,
      });
    if (!delivered || error) this.buffer.unshift(...batch);
    while (this.buffer.length > maxEntries) this.buffer.shift();
  }

  private write(level: TLogLevel, event: string, fields: LogFields): string {
    const timestamp = new Date().toISOString();
    const userAgent =
      typeof navigator === "undefined" ? "" : navigator.userAgent;
    const appVersion =
      typeof __APP_VERSION__ === "undefined" ? "dev" : __APP_VERSION__;
    const context: LogFields = {
      "app.version": appVersion,
      "client.session_id": this.tabId,
      "client.route":
        typeof location === "undefined"
          ? "/"
          : routeTemplate(location.pathname),
      "client.online":
        typeof navigator === "undefined" ? false : navigator.onLine,
      "client.visibility":
        typeof document === "undefined" ? "unknown" : document.visibilityState,
      "client.device": /mobile|tablet|ipad|iphone|android/i.test(userAgent)
        ? "mobile"
        : "desktop",
      "client.browser": browserFamily(userAgent),
      "client.request_id": this.lastRequestId,
      "sw.version": this.serviceWorkerVersion,
    };
    const clean = safeFields({ ...context, ...fields });
    const reference =
      typeof clean["request.id"] === "string"
        ? clean["request.id"].slice(0, 8)
        : typeof clean["client.request_id"] === "string"
          ? clean["client.request_id"].slice(0, 8)
          : this.tabId.slice(0, 8);
    const consoleMethod =
      level === LogLevel.debug
        ? "debug"
        : level === LogLevel.info
          ? "info"
          : level;
    if (
      typeof document === "undefined" ||
      document.documentElement.dataset.environment !== "production"
    )
      console[consoleMethod](`[${event}]`, clean);
    if (level === LogLevel.debug) return reference;

    const now = Date.now();
    if (now - this.minuteStartedAt >= 60_000) {
      this.minuteStartedAt = now;
      this.minuteReportCount = 0;
      this.recent.clear();
    }
    if (this.minuteReportCount >= maxReportsPerMinute) return reference;
    const fingerprint = JSON.stringify([
      event,
      clean["error.type"],
      clean["client.route"],
    ]);
    const previous = this.recent.get(fingerprint);
    if (previous !== undefined) {
      const duplicate = this.buffer.find(
        (entry) =>
          entry.event === event &&
          entry.fields["error.type"] === clean["error.type"] &&
          entry.fields["client.route"] === clean["client.route"],
      );
      if (duplicate) {
        duplicate.count += 1;
        duplicate.timestamp = timestamp;
        return reference;
      }
    }
    this.recent.set(fingerprint, now);
    this.minuteReportCount += 1;
    const entry: IClientLogEntry = {
      level,
      event: event.slice(0, 80),
      timestamp,
      count: 1,
      fields: { ...clean, "client.reference": reference },
    };
    this.buffer.push(entry);
    while (this.buffer.length > maxEntries) this.buffer.shift();
    if (this.buffer.length >= flushAt) void this.flush();
    return reference;
  }

  private readonly flushOnOnline = () => void this.flush();
  private readonly flushOnHide = () => void this.flush(true);
  private readonly flushWhenHidden = () => {
    if (document.visibilityState === "hidden") void this.flush(true);
  };

  private readonly onWorkerMessage = (message: MessageEvent<unknown>) => {
    if (
      typeof message.data !== "object" ||
      message.data === null ||
      !("type" in message.data) ||
      message.data.type !== "log"
    )
      return;
    const data = message.data as {
      event?: unknown;
      level?: unknown;
      fields?: unknown;
      version?: unknown;
    };
    if (typeof data.version === "string")
      this.serviceWorkerVersion = data.version.slice(0, 32);
    if (
      typeof data.event !== "string" ||
      !/^[a-z][a-z0-9._-]{0,79}$/.test(data.event) ||
      (data.level !== "info" && data.level !== "warn" && data.level !== "error")
    )
      return;
    const fields =
      typeof data.fields === "object" && data.fields !== null
        ? (data.fields as LogFields)
        : {};
    this.write(data.level, data.event, fields);
  };

  private isDevelopment(): boolean {
    return (
      typeof document === "undefined" ||
      document.documentElement.dataset.environment !== "production"
    );
  }
}

export function reportResourceFallback(name: string, error: unknown): void {
  const fields: LogFields = { "resource.name": name };
  if (error instanceof Error) {
    fields["error.type"] = error.name;
    fields["error.message"] = error.message.slice(0, 300);
  }
  LogService.instance.warn("resource.fallback", fields);
}
