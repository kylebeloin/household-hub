import type { LogLevel } from "./LogLevel";

/** Event attributes, named with OpenTelemetry semantic conventions where one exists (`http.route`, `error.type`). */
export type LogFields = Readonly<Record<string, unknown>>;

/** Writes one structured event per call; `event` is a stable, dotted name such as `http.request`. */
export interface ILogger {
  debug(event: string, fields?: LogFields): void;
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
  fatal(event: string, fields?: LogFields): void;
  /** A logger that adds `fields` to every event it writes. */
  child(fields: LogFields): ILogger;
  isEnabled(level: LogLevel): boolean;
}
