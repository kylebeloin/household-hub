export const HealthStatus = {
  Ok: "ok",
  Error: "error",
} as const;

export type HealthStatus = (typeof HealthStatus)[keyof typeof HealthStatus];
