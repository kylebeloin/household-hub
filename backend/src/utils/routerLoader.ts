import type { Express, RequestHandler } from "express";
import {
  getControllerPrefix,
  getGuard,
  getRoutes,
  type Middleware,
  type RouteHandler,
} from "../decorators";
import { HttpStatus, HttpMethodNotAllowed } from "../http";
import { requireAdmin, requireAuth } from "../middleware";
import type { IAuthService } from "../services/auth";

/**
 * Registers every decorated route of the controller instances and writes the
 * response from the handler's return value. A known path with another method
 * answers 405 with Allow.
 */
export function loadControllers(
  app: Express,
  controllers: object[],
  auth: IAuthService,
): void {
  const authenticate = requireAuth(auth);
  for (const controller of controllers) {
    const prefix = getControllerPrefix(controller.constructor);
    const allowed = new Map<string, string[]>();

    for (const route of getRoutes(controller)) {
      const path = `${prefix}${route.path}`;
      const source = route.middleware as
        Middleware[] | ((instance: object) => Middleware[]);
      const guard = getGuard(controller, route.handlerName);
      const guards: Middleware[] =
        guard === "admin"
          ? [authenticate, requireAdmin]
          : guard === "protected"
            ? [authenticate]
            : [];
      const middleware = [
        ...guards,
        ...(typeof source === "function" ? source(controller) : source),
      ];
      const handle = (controller as Record<string | symbol, RouteHandler>)[
        route.handlerName
      ].bind(controller);

      const respond: RequestHandler = async (request, response) => {
        const body = await handle(request, response);
        if (body === undefined) {
          response.status(HttpStatus.NoContent).end();
          return;
        }
        if (route.status !== undefined) response.status(route.status);
        response.json(body);
      };

      app[route.method](path, ...middleware, respond);

      allowed.set(path, [
        ...(allowed.get(path) ?? []),
        route.method.toUpperCase(),
      ]);
    }

    for (const [path, methods] of allowed) {
      app.all(path, (_request, _response, next) => {
        next(new HttpMethodNotAllowed(methods));
      });
    }
  }
}
