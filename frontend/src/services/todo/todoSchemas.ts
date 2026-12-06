import { z } from "zod";
import { todoItemSchema, type ITodoItem } from "../../models";

export const todoListSchema = z.array(todoItemSchema) satisfies z.ZodType<
  ITodoItem[]
>;

interface ITodoErrorResponse {
  error: string;
  code?: string;
}

export const todoErrorSchema = z.object({
  error: z.string(),
  code: z.string().optional(),
}) satisfies z.ZodType<ITodoErrorResponse>;

export const todoEmptyResponseSchema = z.literal("");
