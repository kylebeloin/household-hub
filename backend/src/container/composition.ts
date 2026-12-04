import { readConfig, type AppConfig } from "../config";
import {
  AuthController,
  HealthController,
  HouseholdController,
} from "../controllers";
import { HealthRepository } from "../repositories/health";
import { PostgresHouseholdRepository } from "../repositories/household";
import { PostgresUserRepository } from "../repositories/user";
import { AuthService } from "../services/auth";
import { HealthService } from "../services/health";
import { HouseholdService } from "../services/household";
import { Container } from "./container";
import { Tokens } from "./tokens";

/** The only place that knows which concrete classes implement each dependency. */
export function createContainer(config: AppConfig = readConfig()): Container {
  return new Container()
    .singleton(Tokens.config, () => config)
    .singleton(Tokens.healthRepository, () => new HealthRepository())
    .singleton(Tokens.userRepository, () => new PostgresUserRepository())
    .singleton(
      Tokens.householdRepository,
      () => new PostgresHouseholdRepository(),
    )
    .singleton(
      Tokens.healthChecker,
      (c) => new HealthService(c.resolve(Tokens.healthRepository)),
    )
    .singleton(
      AuthService,
      (c) =>
        new AuthService(
          c.resolve(Tokens.userRepository),
          c.resolve(Tokens.config).sessionSecret,
        ),
    )
    .singleton(Tokens.auth, (c) => c.resolve(AuthService))
    .singleton(
      Tokens.households,
      (c) => new HouseholdService(c.resolve(Tokens.householdRepository)),
    )
    .singleton(Tokens.controllers, (c) => [
      new HealthController(c.resolve(Tokens.healthChecker)),
      new AuthController(
        c.resolve(Tokens.auth),
        c.resolve(Tokens.config).cookieSecure,
      ),
      new HouseholdController(
        c.resolve(Tokens.auth),
        c.resolve(Tokens.households),
      ),
    ]);
}
