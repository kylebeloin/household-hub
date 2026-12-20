export const LogLevel = {
  debug: "debug",
  info: "info",
  warn: "warn",
  error: "error",
  fatal: "fatal",
} as const;
export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

/** OpenTelemetry `SeverityNumber` for the first slot of each level's range. */
export const severityNumber: Readonly<Record<LogLevel, number>> = {
  debug: 5,
  info: 9,
  warn: 13,
  error: 17,
  fatal: 21,
};

export const LogFormat = { json: "json", pretty: "pretty" } as const;
export type LogFormat = (typeof LogFormat)[keyof typeof LogFormat];

export const ServiceName = {
  api: "api",
  worker: "worker",
  migrate: "migrate",
  cli: "cli",
} as const;
export type ServiceName = (typeof ServiceName)[keyof typeof ServiceName];
