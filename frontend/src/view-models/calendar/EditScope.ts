export const EditScope = {
  This: "this",
  Following: "following",
  All: "all",
} as const;

export type EditScope = (typeof EditScope)[keyof typeof EditScope];
