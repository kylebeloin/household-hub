import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const ChoresPage = lazyPage(() =>
  import("./ChoresPage").then((module) => module.ChoresPage),
);

export const routes: RouteObject = {
  path: "chores",
  Component: Layout,
  children: [{ index: true, Component: ChoresPage }],
};
