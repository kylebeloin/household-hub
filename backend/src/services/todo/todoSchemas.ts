import { z } from "zod";
import type { ITodoItemInput, ITodoItemUpdate } from "../../models/todo";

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
