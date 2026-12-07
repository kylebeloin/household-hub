export interface IGroceryList {
  id: string;
  name: string;
  tag: string | null;
  createdBy: string;
  completedAt: string | null;
  completedBy: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  checkedCount: number;
}
