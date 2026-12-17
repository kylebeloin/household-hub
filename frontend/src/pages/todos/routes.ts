import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const TodosPage = lazyPage(() =>
  import("./TodosPage").then((module) => module.TodosPage),
);

export const routes: RouteObject = {
  path: "todos",
  Component: Layout,
  children: [{ index: true, Component: TodosPage }],
};
