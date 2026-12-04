import type { RouteObject } from "react-router";
import { Layout } from "./Layout";
import { SettingsPage } from "./SettingsPage";

export const routes: RouteObject = {
  path: "settings",
  Component: Layout,
  children: [{ index: true, Component: SettingsPage }],
};
