import type { RouteObject } from "react-router";
import { Layout } from "./Layout";
import { LoginPage } from "./LoginPage";

export const routes: RouteObject = {
  path: "login",
  Component: Layout,
  children: [{ index: true, Component: LoginPage }],
};
