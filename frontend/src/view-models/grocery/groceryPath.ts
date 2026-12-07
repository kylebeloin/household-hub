/** The page for one grocery list. */
export const groceryPath = (listId: string) =>
  `/groceries/${encodeURIComponent(listId)}`;
