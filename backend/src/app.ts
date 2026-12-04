import { createServer, type Server } from "node:http";
import "reflect-metadata";
import express from "express";
import { AuthController, HealthController, HouseholdController, type IHouseholdService } from "./controllers";
import { errorHandler, notFound, securityHeaders } from "./middleware";
import type { IAuthService, IHealthChecker } from "./types";
import { loadControllers } from "./utils/router-loader";

export { requireAdmin, requireAuth } from "./middleware";

export function createApp(
  healthService: IHealthChecker, auth?: IAuthService, cookieSecure = false, households?: IHouseholdService,
): Server {
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeaders);
  const controllers: object[] = [new HealthController(healthService)];
  if (auth) {
    controllers.push(new AuthController(auth, cookieSecure));
    if (households) controllers.push(new HouseholdController(auth, households));
  }
  loadControllers(app, controllers);
  app.use(notFound);
  app.use(errorHandler);
  return createServer(app);
}
