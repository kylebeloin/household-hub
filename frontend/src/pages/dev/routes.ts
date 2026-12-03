import { createElement, lazy } from "react";
import type { RouteObject } from "react-router";
import { DevIndexPage, type IDevPageSummary } from "./DevIndexPage";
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
];

export const routes: RouteObject = {
  path: "dev",
  Component: Layout,
  children: [
    { index: true, element: createElement(DevIndexPage, { pages }) },
    ...pages.map(({ path, Component }) => ({ path, Component })),
  ],
};
