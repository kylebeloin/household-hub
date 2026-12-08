import { createElement, lazy } from "react";
import type { RouteObject } from "react-router";
import { DevPage, type IDevPageSummary } from "./DevPage";
import { Layout } from "./Layout";

/** Pages are lazy so their code is only fetched when visited. */
const pages: (IDevPageSummary & Pick<RouteObject, "Component">)[] = [
  {
    path: "notifications",
    title: "Notifications",
    description: "Preview toasts and error banners.",
    Component: lazy(() =>
      import("./NotificationsPage").then((module) => ({
        default: module.NotificationsPage,
      })),
    ),
  },
  {
    path: "status",
    title: "System status",
    description: "Check the API and database.",
    Component: lazy(() =>
      import("./StatusPage").then((module) => ({
        default: module.StatusPage,
      })),
    ),
  },
];

export const routes: RouteObject = {
  path: "dev",
  Component: Layout,
  children: [
    { index: true, element: createElement(DevPage, { pages }) },
    ...pages.map(({ path, Component }) => ({ path, Component })),
  ],
};
