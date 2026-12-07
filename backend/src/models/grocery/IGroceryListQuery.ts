export const GroceryListStatus = {
  Open: "open",
  Completed: "completed",
} as const;
export type GroceryListStatus =
  (typeof GroceryListStatus)[keyof typeof GroceryListStatus];

export interface IGroceryListQuery {
  status: GroceryListStatus;
  /** Matches anywhere in the name or tag, ignoring case. */
  q?: string;
  tag?: string;
}
