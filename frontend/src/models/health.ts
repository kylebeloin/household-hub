import { z } from "zod";

export interface Health {
  status: "ok" | "error";
  database: "ok" | "error";
}

const healthValue = z.enum(["ok", "error"]);

export const healthSchema = z.object({
  status: healthValue,
  database: healthValue,
}) satisfies z.ZodType<Health>;
