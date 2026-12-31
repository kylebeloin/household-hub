import { z } from "zod";

export interface ITodoList {
  id: string;
  householdId: string;
  name: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ITodoListInput {
  name: string;
}

export interface ITodoItem {
  id: string;
  listId: string;
  title: string;
  assigneeUserId: string | null;
  dueAt: string | null;
  createdBy: string;
  completedAt: string | null;
  completedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ITodoInput {
  title: string;
  listId?: string;
  assigneeUserId?: string | null;
  dueAt?: string | null;
}

export interface ITodoUpdate {
  title?: string;
  listId?: string;
  assigneeUserId?: string | null;
  dueAt?: string | null;
  completed?: boolean;
}

export const todoListSchema = z.object({
  id: z.uuid(),
  householdId: z.uuid(),
  name: z.string(),
  isDefault: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<ITodoList>;

export const todoItemSchema = z.object({
  id: z.uuid(),
  listId: z.uuid(),
  title: z.string(),
  assigneeUserId: z.uuid().nullable(),
  dueAt: z.iso.datetime().nullable(),
  createdBy: z.uuid(),
  completedAt: z.iso.datetime().nullable(),
  completedBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<ITodoItem>;
