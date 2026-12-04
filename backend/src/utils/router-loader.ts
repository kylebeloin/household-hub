import type { Express, RequestHandler } from "express";
import { getControllerPrefix, getRoutes } from "../decorators";
import type { Middleware } from "../types";

/** Registers every decorated route of the controller instances; a known path with another method answers 405 with Allow. */
export function loadControllers(app: Express, controllers: object[]): void {
  for (const controller of controllers) {
    const prefix = getControllerPrefix(controller.constructor);
    const allowed = new Map<string, string[]>();
    for (const route of getRoutes(controller)) {
      const path = `${prefix}${route.path}`;
      const source = route.middleware as Middleware[] | ((instance: object) => Middleware[]);
      const middleware = typeof source === "function" ? source(controller) : source;
      const handler = (controller as Record<string | symbol, RequestHandler>)[route.handlerName].bind(controller);
      app[route.method](path, ...middleware, handler);
      allowed.set(path, [...(allowed.get(path) ?? []), route.method.toUpperCase()]);
    }
    for (const [path, methods] of allowed) {
      app.all(path, (_request, response) => {
        response.set("allow", methods.join(", ")).status(405).json({ error: "Method not allowed" });
      });
    }
  }
}
