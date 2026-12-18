import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const HouseholdPage = lazyPage(() =>
  import("./HouseholdPage").then((module) => module.HouseholdPage),
);

export const routes: RouteObject = {
  path: "household",
  Component: Layout,
  children: [{ index: true, Component: HouseholdPage }],
};
