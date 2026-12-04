import type { HealthStatus } from "./HealthStatus";

export interface IHealth {
  status: HealthStatus;
  database: HealthStatus;
}
