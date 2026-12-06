export interface IHealthChecker {
  check(): Promise<{ status: string; database: string }>;
}
