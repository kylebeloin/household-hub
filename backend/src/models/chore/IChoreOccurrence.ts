import type { ChoreOccurrenceStatus } from "./ChoreKinds";

export interface IChoreOccurrence {
  id: string;
  choreId: string;
  assigneeUserId: string | null;
  dueDate: string;
  status: ChoreOccurrenceStatus;
  /** When it was done or skipped, and by whom. */
  resolvedAt: string | null;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string;
}
