import { createContext } from "react";
import type { IGroceryOverview } from "../../services/grocery";
import type { IResolved } from "../../utils/resource";
import type { GroceryOverviewStore } from "./useGroceryOverviewController";

export const GroceryOverviewStoreContext =
  createContext<GroceryOverviewStore | null>(null);

export const GroceryOverviewContext =
  createContext<IResolved<IGroceryOverview> | null>(null);
