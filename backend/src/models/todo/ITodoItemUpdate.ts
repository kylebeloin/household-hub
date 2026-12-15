export interface ITodoItemUpdate {
  title?: string;
  listId?: string;
  assigneeUserId?: string | null;
  completed?: boolean;
}
