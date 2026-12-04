import type { Request, Response } from "express";
import { Controller, Get } from "../decorators";
import type { IHealthChecker } from "../types";

@Controller("/api/health")
export class HealthController {
  constructor(private readonly healthService: IHealthChecker) {}

  @Get()
  async check(_request: Request, response: Response): Promise<void> {
    const health = await this.healthService.check();
    response.status(health.status === "ok" ? 200 : 503).json(health);
  }
}
