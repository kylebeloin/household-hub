import type { IHealth } from "../models/health";
import type { IHealthRepository } from "../repositories/health-repository";

export class HealthService {
  constructor(private readonly repository: IHealthRepository) {}

  async check(): Promise<IHealth> {
    try {
      await this.repository.checkConnection();
      return { status: "ok", database: "ok" };
    } catch {
      return { status: "error", database: "error" };
    }
  }
}
