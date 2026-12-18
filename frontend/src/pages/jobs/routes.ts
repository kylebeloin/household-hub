import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const JobsPage = lazyPage(() =>
  import("./JobsPage").then((module) => module.JobsPage),
);

export const routes: RouteObject = {
  path: "jobs",
  Component: Layout,
  children: [{ index: true, Component: JobsPage }],
};
