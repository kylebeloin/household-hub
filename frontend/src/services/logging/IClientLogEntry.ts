import type { LogLevel } from "./LogLevel";

/** One entry sent to `POST /api/client-logs`; the API validates the same shape. */
export interface IClientLogEntry {
  level: Exclude<LogLevel, "debug">;
  event: string;
  timestamp: string;
  count: number;
  fields: Record<string, string | number | boolean>;
}
