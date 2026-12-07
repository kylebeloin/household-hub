import type { ChoreService } from "../../services/chore";

export type IChoreService = Pick<
  ChoreService,
  | "list"
  | "create"
  | "update"
  | "archive"
  | "due"
  | "complete"
  | "skip"
  | "reopen"
  | "history"
>;
