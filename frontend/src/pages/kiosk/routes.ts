import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const KioskPage = lazyPage(() =>
  import("./KioskPage").then((module) => module.KioskPage),
);

export const routes: RouteObject = {
  path: "kiosk",
  Component: Layout,
  children: [{ index: true, Component: KioskPage }],
};
