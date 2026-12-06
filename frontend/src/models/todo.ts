import { z } from "zod";

export interface ITodoItem {
  id: string;
  listId: string;
  title: string;
  assigneeUserId: string | null;
  createdBy: string;
  completedAt: string | null;
  completedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ITodoInput {
  title: string;
  assigneeUserId?: string | null;
}

export interface ITodoUpdate {
  title?: string;
  assigneeUserId?: string | null;
  completed?: boolean;
}

export interface ITodoFilters {
  assignee?: "me" | "unassigned";
  status?: "open" | "done";
}

export const todoItemSchema = z.object({
  id: z.uuid(),
  listId: z.uuid(),
  title: z.string(),
  assigneeUserId: z.uuid().nullable(),
  createdBy: z.uuid(),
  completedAt: z.iso.datetime().nullable(),
  completedBy: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<ITodoItem>;
