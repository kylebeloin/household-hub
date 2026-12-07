export interface IGroceryListInput {
  name: string;
  tag?: string | null;
  /** Copies this list's items, unchecked, into the new list. */
  copyFromId?: string;
}
