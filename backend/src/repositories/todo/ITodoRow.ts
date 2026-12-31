export interface ITodoRow {
  id: string;
  list_id: string;
  title: string;
  assignee_user_id: string | null;
  due_at: Date | null;
  created_by: string;
  completed_at: Date | null;
  completed_by: string | null;
  created_at: Date;
  updated_at: Date;
}
