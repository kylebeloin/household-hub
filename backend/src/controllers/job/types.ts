import type { JobDashboardService } from "../../services/job";

export type IJobDashboardService = Pick<
  JobDashboardService,
  "summary" | "list" | "retry"
>;
