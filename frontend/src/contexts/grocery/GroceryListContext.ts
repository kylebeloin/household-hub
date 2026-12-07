import { createContext } from "react";
import type { IGroceryListDetail } from "../../models";
import type { IResolved } from "../../utils/resource";
import type { GroceryListStore } from "./useGroceryListController";

export const GroceryListStoreContext = createContext<GroceryListStore | null>(
  null,
);

export const GroceryListContext =
  createContext<IResolved<IGroceryListDetail> | null>(null);
