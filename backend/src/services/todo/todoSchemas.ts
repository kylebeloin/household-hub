import { z } from "zod";
import type { ITodoItemUpdate } from "../../models/todo";
import type { ITodoFilters, ITodoItemInput } from "../../repositories/todo";

export const todoInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    assigneeUserId: z
      .uuid()
      .transform((id) => id.toLowerCase())
      .nullable()
      .optional(),
  })
  .strict() satisfies z.ZodType<ITodoItemInput>;

export const todoUpdateSchema = todoInputSchema
  .partial()
  .extend({
    completed: z.boolean().optional(),
  })
  .refine((value) =>
    Object.values(value).some((field) => field !== undefined),
  ) satisfies z.ZodType<ITodoItemUpdate>;

export const todoQuerySchema = z
  .object({
    assignee: z.literal(["me", "unassigned"]).optional(),
    status: z.literal(["open", "done"]).default("open"),
  })
  .strict() satisfies z.ZodType<ITodoFilters>;
