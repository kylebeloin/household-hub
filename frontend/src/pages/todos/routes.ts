import type { RouteObject } from "react-router";
import { Layout } from "./Layout";
import { TodosPage } from "./TodosPage";

export const routes: RouteObject = {
  path: "todos",
  Component: Layout,
  children: [{ index: true, Component: TodosPage }],
};
