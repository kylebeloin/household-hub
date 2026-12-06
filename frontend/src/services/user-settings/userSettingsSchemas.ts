import { z } from "zod";

export const userContextChangedSchema = z.object({
  code: z.literal("USER_CONTEXT_CHANGED"),
});
