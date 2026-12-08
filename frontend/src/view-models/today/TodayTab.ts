export const TodayTab = {
  Tasks: "tasks",
  Groceries: "groceries",
} as const;

export type TodayTab = (typeof TodayTab)[keyof typeof TodayTab];
