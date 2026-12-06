export const TodoStatus = {
  Open: "open",
  Done: "done",
} as const;

export type TodoStatus = (typeof TodoStatus)[keyof typeof TodoStatus];
