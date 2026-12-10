import { z } from "zod";

export const dueQuerySchema = z.object({
  includeCompleted: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});
