import type { IDeadlineDraft } from "../../../view-models/todo";

export interface ITodoItemFormInputs extends IDeadlineDraft {
  title: string;
  listId: string;
}
