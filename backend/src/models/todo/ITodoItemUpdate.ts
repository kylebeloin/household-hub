export interface ITodoItemUpdate {
  title?: string;
  listId?: string;
  assigneeUserId?: string | null;
  dueAt?: string | null;
  completed?: boolean;
}
