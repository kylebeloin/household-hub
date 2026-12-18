import type { TodoService } from "../../services/todo";

export type ITodoService = Pick<
  TodoService,
  | "list"
  | "create"
  | "update"
  | "delete"
  | "listLists"
  | "createList"
  | "renameList"
  | "deleteList"
>;
