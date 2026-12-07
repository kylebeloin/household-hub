export interface IGroceryListRow {
  id: string;
  name: string;
  tag: string | null;
  created_by: string;
  completed_at: Date | null;
  completed_by: string | null;
  created_at: Date;
  updated_at: Date;
  item_count: number;
  checked_count: number;
}

export interface IGroceryItemRow {
  id: string;
  list_id: string;
  name: string;
  quantity: string | null;
  category: string | null;
  added_by: string;
  checked_at: Date | null;
  checked_by: string | null;
  created_at: Date;
  updated_at: Date;
}
