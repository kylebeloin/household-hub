import { createServer, type Server } from "node:http";
import "reflect-metadata";
import express from "express";
import { Tokens, type IResolver } from "./container";
import {
  currentRequest,
  errorHandler,
  notFound,
  requestLog,
  securityHeaders,
} from "./middleware";
import { loadControllers } from "./utils/routerLoader";

export { requireAdmin, requireAuth } from "./middleware";

export function createApp(services: IResolver): Server {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", services.resolve(Tokens.config).trustProxyHops);
  app.use(currentRequest);
  app.use(requestLog(services.resolve(Tokens.logger)));
  app.use(securityHeaders);
  loadControllers(
    app,
    services.resolve(Tokens.controllers),
    services.resolve(Tokens.auth),
  );
  app.use(notFound);
  app.use(errorHandler);
  return createServer(app);
}
