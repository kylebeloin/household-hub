import type { ILogger, LogFields } from "./ILogger";
import {
  LogFormat,
  LogLevel,
  severityNumber,
  type ServiceName,
} from "./LogLevel";
import { LogScope } from "./LogScope";
import { sanitizeFields } from "./sanitize";

export interface ILoggerOptions {
  level: LogLevel;
  format: LogFormat;
  /** Fields on every event, such as `service.name`. */
  base: LogFields;
  write: (line: string) => void;
  now?: () => Date;
}

const hiddenInPretty = new Set([
  "timestamp",
  "level",
  "severity_number",
  "event.name",
  "service.name",
  "service.version",
  "exception.stacktrace",
]);

function formatPretty(record: Record<string, unknown>): string {
  const time = String(record.timestamp).slice(11, 23);
  const level = String(record.level).toUpperCase().padEnd(5);
  const fields = Object.entries(record)
    .filter(([key]) => !hiddenInPretty.has(key))
    .map(
      ([key, value]) =>
        `${key}=${typeof value === "string" ? value : JSON.stringify(value)}`,
    );
  const stack = record["exception.stacktrace"];
  const head = [time, level, record["service.name"], record["event.name"]]
    .concat(fields)
    .join(" ");
  return typeof stack === "string"
    ? `${head}\n  ${stack.split("\n").join("\n  ")}`
    : head;
}

/** Writes one JSON object per line (or a readable line in `pretty` format) to its sink. */
export class Logger implements ILogger {
  private readonly base: LogFields;

  constructor(private readonly options: ILoggerOptions) {
    this.base = sanitizeFields(options.base);
  }

  isEnabled(level: LogLevel): boolean {
    return severityNumber[level] >= severityNumber[this.options.level];
  }

  debug(event: string, fields?: LogFields): void {
    this.write(LogLevel.debug, event, fields);
  }

  info(event: string, fields?: LogFields): void {
    this.write(LogLevel.info, event, fields);
  }

  warn(event: string, fields?: LogFields): void {
    this.write(LogLevel.warn, event, fields);
  }

  error(event: string, fields?: LogFields): void {
    this.write(LogLevel.error, event, fields);
  }

  fatal(event: string, fields?: LogFields): void {
    this.write(LogLevel.fatal, event, fields);
  }

  child(fields: LogFields): ILogger {
    return new Logger({
      ...this.options,
      base: { ...this.options.base, ...fields },
    });
  }

  private write(level: LogLevel, event: string, fields: LogFields = {}): void {
    if (!this.isEnabled(level)) return;
    const record = {
      timestamp: (this.options.now?.() ?? new Date()).toISOString(),
      level,
      severity_number: severityNumber[level],
      "event.name": event,
      ...this.base,
      ...sanitizeFields(LogScope.current?.correlation ?? {}),
      ...sanitizeFields(fields),
    };
    this.options.write(
      `${this.options.format === LogFormat.pretty ? formatPretty(record) : JSON.stringify(record)}\n`,
    );
  }
}

export interface ICreateLoggerOptions {
  service: ServiceName;
  level?: LogLevel;
  format?: LogFormat;
  version?: string;
}

/** The process logger: stdout, where the container runtime collects and rotates it. */
export function createLogger({
  service,
  level = LogLevel.info,
  format = LogFormat.json,
  version = "dev",
}: ICreateLoggerOptions): ILogger {
  return new Logger({
    level,
    format,
    base: { "service.name": service, "service.version": version },
    write: (line) => process.stdout.write(line),
  });
}
