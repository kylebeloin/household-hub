import { z } from "zod";
import { JobStatus } from "../../models/job";

export const jobListQuerySchema = z.object({
  status: z.enum(JobStatus).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
