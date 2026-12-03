import type { Health } from "../models/health";
import type { HealthRepository } from "../repositories/health-repository";

export class HealthService {
  constructor(private readonly repository: HealthRepository) {}

  async check(): Promise<Health> {
    try {
      await this.repository.checkConnection();
      return { status: "ok", database: "ok" };
    } catch {
      return { status: "error", database: "error" };
    }
  }
}
