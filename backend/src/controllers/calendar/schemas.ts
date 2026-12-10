import { z } from "zod";
import { uuidParam } from "../../middleware";
import { occurrenceKeySchema } from "../../services/calendar";

export const occurrenceParamsSchema = z.object({
  id: uuidParam,
  originalStart: occurrenceKeySchema,
});

export type OccurrenceParams = z.infer<typeof occurrenceParamsSchema>;
