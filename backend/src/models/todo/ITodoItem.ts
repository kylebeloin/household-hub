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
