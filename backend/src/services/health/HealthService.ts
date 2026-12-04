import type { IHealth } from "../../models/health";
import type { IHealthRepository } from "../../repositories/health";
import { tryCatch } from "../../utils/tryCatch";

export class HealthService {
  constructor(private readonly repository: IHealthRepository) {}

  async check(): Promise<IHealth> {
    const [, error] = await tryCatch(() => this.repository.checkConnection());
    return error
      ? { status: "error", database: "error" }
      : { status: "ok", database: "ok" };
  }
}
