import type { Request } from "express";
import { z } from "zod";
import { Admin, Controller, Get, Post } from "../../decorators";
import { HttpBadRequest, RequestContext } from "../../http";
import { validateParams } from "../../middleware";
import type { IJobRecord, IJobSummary } from "../../models/job";
import { jobListQuerySchema } from "../../services/job";
import { unwrap } from "../../utils/unwrap";
import type { IJobDashboardService } from "./types";

const jobParamsSchema = z.object({ id: z.uuid().toLowerCase() });

@Controller("/api/jobs")
@Admin()
export class JobController {
  constructor(private readonly jobs: IJobDashboardService) {}

  private get current(): RequestContext {
    return RequestContext.current;
  }

  @Get("/summary")
  async summary(): Promise<IJobSummary> {
    return unwrap(await this.jobs.summary(this.current.user.id));
  }

  @Get()
  async list(request: Request): Promise<IJobRecord[]> {
    const query = jobListQuerySchema.safeParse(request.query);
    if (!query.success) throw new HttpBadRequest();
    return unwrap(await this.jobs.list(this.current.user.id, query.data));
  }

  @Post("/:id/retry", [validateParams(jobParamsSchema)])
  async retry(): Promise<IJobRecord> {
    const { id } =
      this.current.validatedParams<z.infer<typeof jobParamsSchema>>();
    return unwrap(await this.jobs.retry(this.current.user.id, id));
  }
}
