import "reflect-metadata";
import type { ControllerMetadata, HttpMethod, MiddlewareSource } from "../types";

const routesKey = Symbol("controller:routes");

function route<T extends object>(method: HttpMethod, path: string, middleware: MiddlewareSource<T>) {
  return function (target: T, propertyKey: string | symbol): void {
    const routes = [...getRoutes(target)];
    routes.push({ method, path, middleware: middleware as MiddlewareSource<never>, handlerName: propertyKey });
    Reflect.defineMetadata(routesKey, routes, target);
  };
}

export function Get<T extends object = object>(path = "", middleware: MiddlewareSource<T> = []) {
  return route<T>("get", path, middleware);
}

export function Post<T extends object = object>(path = "", middleware: MiddlewareSource<T> = []) {
  return route<T>("post", path, middleware);
}

export function Put<T extends object = object>(path = "", middleware: MiddlewareSource<T> = []) {
  return route<T>("put", path, middleware);
}

export function Delete<T extends object = object>(path = "", middleware: MiddlewareSource<T> = []) {
  return route<T>("delete", path, middleware);
}

export function Patch<T extends object = object>(path = "", middleware: MiddlewareSource<T> = []) {
  return route<T>("patch", path, middleware);
}

export function getRoutes(target: object): ControllerMetadata[] {
  return (Reflect.getMetadata(routesKey, target) as ControllerMetadata[] | undefined) ?? [];
}
