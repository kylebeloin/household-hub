import type { NextFunction, Request, Response } from "express";

export type Middleware = (
  request: Request,
  response: Response,
  next: NextFunction,
) => unknown;

export type HttpMethod = "get" | "post" | "put" | "delete" | "patch";

/** Route middleware, either fixed or built from the controller instance (for injected dependencies). */
export type MiddlewareSource<T = never> =
  Middleware[] | ((controller: T) => Middleware[]);

/** Controller methods return the response body; `undefined` answers 204. */
export type RouteHandler = (request: Request, response: Response) => unknown;
