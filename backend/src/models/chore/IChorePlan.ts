/** When the next occurrence is due and who it is for. */
export interface IChorePlan {
  dueDate: string;
  assigneeUserId: string | null;
}
