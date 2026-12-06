export const TodoTab = {
  Mine: "mine",
  Everyone: "everyone",
} as const;

export type TodoTab = (typeof TodoTab)[keyof typeof TodoTab];
