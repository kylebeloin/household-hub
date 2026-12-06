import { z } from "zod";

export const householdContextChangedSchema = z.object({
  code: z.literal("HOUSEHOLD_CONTEXT_CHANGED"),
});
