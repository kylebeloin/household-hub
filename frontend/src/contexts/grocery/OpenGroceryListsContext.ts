import { createContext } from "react";
import type { IGroceryList } from "../../models";
import type { IResolved } from "../../utils/resource";
import type { OpenGroceryListsStore } from "./useOpenGroceryListsController";

export const OpenGroceryListsStoreContext =
  createContext<OpenGroceryListsStore | null>(null);

export const OpenGroceryListsContext = createContext<IResolved<
  IGroceryList[]
> | null>(null);
