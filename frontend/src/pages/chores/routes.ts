import type { RouteObject } from "react-router";
import { ChoresPage } from "./ChoresPage";
import { Layout } from "./Layout";

export const routes: RouteObject = {
  path: "chores",
  Component: Layout,
  children: [{ index: true, Component: ChoresPage }],
};
