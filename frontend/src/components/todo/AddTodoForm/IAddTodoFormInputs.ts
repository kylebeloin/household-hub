import type { IDeadlineDraft } from "../../../view-models/todo";

export interface IAddTodoFormInputs extends IDeadlineDraft {
  title: string;
  listId: string;
  assigneeUserId: string | null;
}
