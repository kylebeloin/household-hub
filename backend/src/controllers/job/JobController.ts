import type { z } from "zod";
import { Admin, Controller, Get, Post } from "../../decorators";
import { RequestContext } from "../../http";
import {
  idParamsSchema,
  validateParams,
  validateQuery,
  type IdParams,
} from "../../middleware";
import type { IJobRecord, IJobSummary } from "../../models/job";
import { jobListQuerySchema } from "../../services/job";
import { unwrap } from "../../utils/unwrap";
import type { IJobDashboardService } from "./types";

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

  @Get("", [validateQuery(jobListQuerySchema)])
  async list(): Promise<IJobRecord[]> {
    return unwrap(
      await this.jobs.list(
        this.current.user.id,
        this.current.validatedQuery<z.infer<typeof jobListQuerySchema>>(),
      ),
    );
  }

  @Post("/:id/retry", [validateParams(idParamsSchema)])
  async retry(): Promise<IJobRecord> {
    const { id } = this.current.validatedParams<IdParams>();
    return unwrap(await this.jobs.retry(this.current.user.id, id));
  }
}
