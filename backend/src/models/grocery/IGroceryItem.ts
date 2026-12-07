export interface IGroceryItem {
  id: string;
  listId: string;
  name: string;
  quantity: string | null;
  category: string | null;
  addedBy: string;
  checkedAt: string | null;
  checkedBy: string | null;
  createdAt: string;
  updatedAt: string;
}
