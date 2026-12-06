import type { HttpMethod, MiddlewareSource } from "./types";

export interface IControllerMetadata {
  path: string;
  method: HttpMethod;
  middleware: MiddlewareSource<never>;
  handlerName: string | symbol;
  status?: number;
}
