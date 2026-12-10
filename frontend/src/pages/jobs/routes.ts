import type { RouteObject } from "react-router";
import { JobsPage } from "./JobsPage";
import { Layout } from "./Layout";

export const routes: RouteObject = {
  path: "jobs",
  Component: Layout,
  children: [{ index: true, Component: JobsPage }],
};
