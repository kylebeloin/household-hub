import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const SettingsPage = lazyPage(() =>
  import("./SettingsPage").then((module) => module.SettingsPage),
);

export const routes: RouteObject = {
  path: "settings",
  Component: Layout,
  children: [{ index: true, Component: SettingsPage }],
};
