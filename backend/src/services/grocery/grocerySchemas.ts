import { z } from "zod";
import {
  GroceryListStatus,
  type IGroceryItemInput,
  type IGroceryItemUpdate,
  type IGroceryListInput,
  type IGroceryListQuery,
  type IGroceryListUpdate,
} from "../../models/grocery";

const idSchema = z.uuid().transform((id) => id.toLowerCase());
const nonEmpty = (value: object) =>
  Object.values(value).some((field) => field !== undefined);
/** Blank clears the field. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable()
    .optional();

const groceryTagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(40)
  .transform((value) => value || null);

export const groceryListInputSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    tag: groceryTagSchema.nullable().optional(),
    copyFromId: idSchema.optional(),
  })
  .strict() satisfies z.ZodType<IGroceryListInput>;

export const groceryListUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    tag: groceryTagSchema.nullable().optional(),
    completed: z.boolean().optional(),
  })
  .strict()
  .refine(nonEmpty) satisfies z.ZodType<IGroceryListUpdate>;

export const groceryListQuerySchema = z.object({
  status: z
    .enum([GroceryListStatus.Open, GroceryListStatus.Completed])
    .default(GroceryListStatus.Open),
  q: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || undefined)
    .optional(),
  tag: groceryTagSchema.transform((value) => value ?? undefined).optional(),
}) satisfies z.ZodType<IGroceryListQuery>;

export const groceryItemInputSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    quantity: optionalText(40),
    category: optionalText(40),
  })
  .strict() satisfies z.ZodType<IGroceryItemInput>;

export const groceryItemUpdateSchema = groceryItemInputSchema
  .partial()
  .extend({ checked: z.boolean().optional() })
  .refine(nonEmpty) satisfies z.ZodType<IGroceryItemUpdate>;
