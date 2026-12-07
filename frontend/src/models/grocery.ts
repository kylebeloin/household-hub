import { z } from "zod";

export interface IGroceryItem {
  id: string;
  listId: string;
  name: string;
  quantity: string | null;
  category: string | null;
  addedBy: string;
  checkedAt: string | null;
  checkedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IGroceryList {
  id: string;
  name: string;
  tag: string | null;
  createdBy: string;
  completedAt: string | null;
  completedBy: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  checkedCount: number;
}

export interface IGroceryListDetail extends IGroceryList {
  items: IGroceryItem[];
}

export interface IGroceryListInput {
  name: string;
  tag?: string | null;
  /** Copies this list's items, unchecked, into the new list. */
  copyFromId?: string;
}

export interface IGroceryListUpdate {
  name?: string;
  tag?: string | null;
  completed?: boolean;
}

export interface IGroceryItemInput {
  name: string;
  quantity?: string | null;
  category?: string | null;
}

export interface IGroceryItemUpdate {
  name?: string;
  quantity?: string | null;
  category?: string | null;
  checked?: boolean;
}

export const groceryItemSchema = z.object({
  id: z.uuid(),
  listId: z.uuid(),
  name: z.string(),
  quantity: z.string().nullable(),
  category: z.string().nullable(),
  addedBy: z.uuid(),
  checkedAt: z.iso.datetime().nullable(),
  checkedBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IGroceryItem>;

export const groceryListSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  tag: z.string().nullable(),
  createdBy: z.uuid(),
  completedAt: z.iso.datetime().nullable(),
  completedBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  itemCount: z.number().int().nonnegative(),
  checkedCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IGroceryList>;

export const groceryListDetailSchema = groceryListSchema.extend({
  items: z.array(groceryItemSchema),
}) satisfies z.ZodType<IGroceryListDetail>;
