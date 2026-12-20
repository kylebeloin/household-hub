import { z } from "zod";

const fieldValueSchema = z.union([
  z.string().max(1500),
  z.number().finite(),
  z.boolean(),
]);

const entrySchema = z
  .object({
    level: z.enum(["info", "warn", "error"]),
    event: z.string().regex(/^[a-z][a-z0-9._-]{0,79}$/),
    timestamp: z.iso.datetime(),
    count: z.number().int().min(1).max(10_000),
    fields: z
      .record(z.string().max(80), fieldValueSchema)
      .refine((fields) => Object.keys(fields).length <= 30),
  })
  .strict();

export const clientLogsSchema = z
  .object({
    entries: z.array(entrySchema).min(1).max(20),
  })
  .strict();

export type ClientLogEntry = z.infer<typeof entrySchema>;
export type ClientLogsInput = z.infer<typeof clientLogsSchema>;
