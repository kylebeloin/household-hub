import { healthSchema } from "../models";
import type { IHealth } from "../models";
import { zodValidate } from "../utils/validation";

// The API returns 503 with a valid body when a dependency is down.
const HEALTH_STATUS_CODES = [200, 503];

export class HealthService {
  static async getHealth(signal?: AbortSignal): Promise<IHealth> {
    const response = await fetch("/api/health", { signal, cache: "no-store" });
    if (!HEALTH_STATUS_CODES.includes(response.status))
      throw new Error("Health request failed");
    const [health, error] = zodValidate(await response.json(), healthSchema);
    if (error) throw error;
    return health;
  }
}
