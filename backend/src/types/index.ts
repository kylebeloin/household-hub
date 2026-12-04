import type { NextFunction, Request, Response } from "express";
import type { IUser } from "../models/user";

export type Handler = (request: Request, response: Response, next: NextFunction) => unknown;
export type Middleware = (request: Request, response: Response, next: NextFunction) => unknown;

export type HttpMethod = "get" | "post" | "put" | "delete" | "patch";

/** Route middleware, either fixed or built from the controller instance (for injected dependencies). */
export type MiddlewareSource<T = never> = Middleware[] | ((controller: T) => Middleware[]);

export interface IControllerMetadata {
  path: string;
  method: HttpMethod;
  middleware: MiddlewareSource<never>;
  handlerName: string | symbol;
}

export type ControllerMetadata = IControllerMetadata;

export interface IAuthService {
  login(email: string, password: string): Promise<{ user: IUser; token: string } | null>;
  currentUser(token: string): Promise<IUser | null>;
}

export interface IHealthChecker {
  check(): Promise<{ status: string; database: string }>;
}
