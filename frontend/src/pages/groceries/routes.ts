import type { RouteObject } from "react-router";
import { GroceriesPage } from "./GroceriesPage";
import { GroceryListPage } from "./GroceryListPage";
import { Layout } from "./Layout";

export const routes: RouteObject = {
  path: "groceries",
  Component: Layout,
  children: [
    { index: true, Component: GroceriesPage },
    { path: ":listId", Component: GroceryListPage },
  ],
};
