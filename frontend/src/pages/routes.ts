import type { RouteObject } from "react-router";
import { EnvironmentService } from "../services/environment";
import { routes as calendarRoutes } from "./calendar/routes";
import { routes as devRoutes } from "./dev/routes";
import { HomePage } from "./HomePage";
import { routes as householdRoutes } from "./household/routes";
import { KioskPage } from "./KioskPage";
import { Layout } from "./Layout";
import { routes as loginRoutes } from "./login/routes";
import { NotFoundPage } from "./NotFoundPage";
import { routes as settingsRoutes } from "./settings/routes";
import { routes as todoRoutes } from "./todos/routes";

export const routes: RouteObject = {
  Component: Layout,
  children: [
    loginRoutes,
    { index: true, Component: HomePage },
    householdRoutes,
    calendarRoutes,
    settingsRoutes,
    todoRoutes,
    { path: "kiosk", Component: KioskPage },
    ...(EnvironmentService.isProduction() ? [] : [devRoutes]),
    { path: "*", Component: NotFoundPage },
  ],
};
