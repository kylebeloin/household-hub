import type { RouteObject } from "react-router";
import { KioskPage } from "./KioskPage";
import { Layout } from "./Layout";

export const routes: RouteObject = {
  path: "kiosk",
  Component: Layout,
  children: [{ index: true, Component: KioskPage }],
};
