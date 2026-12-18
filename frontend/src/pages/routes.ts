import type { RouteObject } from "react-router";
import { EnvironmentService } from "../services/environment";
import { lazyPage } from "../utils/routing";
import { routes as calendarRoutes } from "./calendar/routes";
import { routes as choreRoutes } from "./chores/routes";
import { routes as devRoutes } from "./dev/routes";
import { routes as groceryRoutes } from "./groceries/routes";
import { routes as householdRoutes } from "./household/routes";
import { routes as jobRoutes } from "./jobs/routes";
import { routes as kioskRoutes } from "./kiosk/routes";
import { Layout } from "./Layout";
import { routes as loginRoutes } from "./login/routes";
import { routes as settingsRoutes } from "./settings/routes";
import { routes as todoRoutes } from "./todos/routes";

const HomePage = lazyPage(() =>
  import("./HomePage").then((module) => module.HomePage),
);
const NotFoundPage = lazyPage(() =>
  import("./NotFoundPage").then((module) => module.NotFoundPage),
);

export const routes: RouteObject = {
  Component: Layout,
  children: [
    loginRoutes,
    { index: true, Component: HomePage },
    householdRoutes,
    calendarRoutes,
    settingsRoutes,
    todoRoutes,
    choreRoutes,
    groceryRoutes,
    kioskRoutes,
    jobRoutes,
    ...(EnvironmentService.isProduction() ? [] : [devRoutes]),
    { path: "*", Component: NotFoundPage },
  ],
};
