import type { RouteObject } from "react-router";
import { CalendarPage } from "./CalendarPage";
import { Layout } from "./Layout";

export const routes: RouteObject = {
  path: "calendar",
  Component: Layout,
  children: [{ index: true, Component: CalendarPage }],
};
