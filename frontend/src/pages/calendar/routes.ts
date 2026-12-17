import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const CalendarPage = lazyPage(() =>
  import("./CalendarPage").then((module) => module.CalendarPage),
);

export const routes: RouteObject = {
  path: "calendar",
  Component: Layout,
  children: [{ index: true, Component: CalendarPage }],
};
