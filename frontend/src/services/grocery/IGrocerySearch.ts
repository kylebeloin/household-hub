export interface IGrocerySearch {
  status: "open" | "completed";
  /** Matches anywhere in a list's name or tag, ignoring case. */
  q?: string;
  tag?: string;
}
