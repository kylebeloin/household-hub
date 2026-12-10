import { z } from "zod";
import { uuidParam } from "../../middleware";

export const itemParamsSchema = z.object({ id: uuidParam, itemId: uuidParam });

export type ItemParams = z.infer<typeof itemParamsSchema>;
