import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const GroceriesPage = lazyPage(() =>
  import("./GroceriesPage").then((module) => module.GroceriesPage),
);
const GroceryListPage = lazyPage(() =>
  import("./GroceryListPage").then((module) => module.GroceryListPage),
);

export const routes: RouteObject = {
  path: "groceries",
  Component: Layout,
  children: [
    { index: true, Component: GroceriesPage },
    { path: ":listId", Component: GroceryListPage },
  ],
};
