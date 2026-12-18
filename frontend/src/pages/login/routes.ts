import type { RouteObject } from "react-router";
import { lazyPage } from "../../utils/routing";
import { Layout } from "./Layout";

const LoginPage = lazyPage(() =>
  import("./LoginPage").then((module) => module.LoginPage),
);

export const routes: RouteObject = {
  path: "login",
  Component: Layout,
  children: [{ index: true, Component: LoginPage }],
};
