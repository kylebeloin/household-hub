import type { RouteObject } from "react-router";
import { HouseholdPage } from "./HouseholdPage";
import { Layout } from "./Layout";

export const routes: RouteObject = {
  path: "household",
  Component: Layout,
  children: [{ index: true, Component: HouseholdPage }],
};
