import "reflect-metadata";
import type { IControllerMetadata } from "./IControllerMetadata";
import type { IRouteOptions } from "./IRouteOptions";
import type { HttpMethod, MiddlewareSource } from "./types";

const routesKey = Symbol("controller:routes");

function route<T extends object>(
  method: HttpMethod,
  path: string,
  middleware: MiddlewareSource<T>,
  options: IRouteOptions,
) {
  return function (target: T, propertyKey: string | symbol): void {
    const routes = [...getRoutes(target)];
    routes.push({
      method,
      path,
      middleware: middleware as MiddlewareSource<never>,
      handlerName: propertyKey,
      status: options.status,
    });
    Reflect.defineMetadata(routesKey, routes, target);
  };
}

export function Get<T extends object = object>(
  path = "",
  middleware: MiddlewareSource<T> = [],
  options: IRouteOptions = {},
) {
  return route<T>("get", path, middleware, options);
}

export function Post<T extends object = object>(
  path = "",
  middleware: MiddlewareSource<T> = [],
  options: IRouteOptions = {},
) {
  return route<T>("post", path, middleware, options);
}

export function Put<T extends object = object>(
  path = "",
  middleware: MiddlewareSource<T> = [],
  options: IRouteOptions = {},
) {
  return route<T>("put", path, middleware, options);
}

export function Delete<T extends object = object>(
  path = "",
  middleware: MiddlewareSource<T> = [],
  options: IRouteOptions = {},
) {
  return route<T>("delete", path, middleware, options);
}

export function Patch<T extends object = object>(
  path = "",
  middleware: MiddlewareSource<T> = [],
  options: IRouteOptions = {},
) {
  return route<T>("patch", path, middleware, options);
}

export function getRoutes(target: object): IControllerMetadata[] {
  return (
    (Reflect.getMetadata(routesKey, target) as
      IControllerMetadata[] | undefined) ?? []
  );
}
