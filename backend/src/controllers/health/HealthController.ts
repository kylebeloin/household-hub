import type { Request, Response } from "express";
import { Controller, Get } from "../../decorators";
import { HttpStatus } from "../../http";
import type { IHealthChecker } from "../../services/health";

@Controller("/api/health")
export class HealthController {
  constructor(private readonly healthService: IHealthChecker) {}

  @Get()
  async check(_request: Request, response: Response) {
    const health = await this.healthService.check();
    if (health.status !== "ok") response.status(HttpStatus.ServiceUnavailable);
    return health;
  }
}
