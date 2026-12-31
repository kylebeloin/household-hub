import { z } from "zod";
import type {
  ITodoItemInput,
  ITodoItemUpdate,
  ITodoListInput,
} from "../../models/todo";

export const todoListInputSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((name) => !name.includes("\u0000")),
}) satisfies z.ZodType<ITodoListInput>;

export const todoInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    listId: z
      .uuid()
      .transform((id) => id.toLowerCase())
      .optional(),
    assigneeUserId: z
      .uuid()
      .transform((id) => id.toLowerCase())
      .nullable()
      .optional(),
    dueAt: z.iso
      .datetime()
      // PostgreSQL has no year zero.
      .refine((value) => !value.startsWith("0000"))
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
