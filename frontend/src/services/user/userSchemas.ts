import { z } from "zod";

export const incorrectPasswordSchema = z.object({
  code: z.literal("INCORRECT_CURRENT_PASSWORD"),
});
