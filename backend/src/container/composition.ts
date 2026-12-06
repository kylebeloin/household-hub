import { readConfig, type AppConfig } from "../config";
import {
  AuthController,
  HealthController,
  HouseholdController,
  TodoController,
  UserSettingsController,
} from "../controllers";
import { HealthRepository } from "../repositories/health";
import { PostgresHouseholdRepository } from "../repositories/household";
import { PostgresTodoRepository } from "../repositories/todo";
import { PostgresUserRepository } from "../repositories/user";
import { PostgresUserSettingsRepository } from "../repositories/user-settings";
import { AuthService } from "../services/auth";
import { HealthService } from "../services/health";
import { HouseholdService } from "../services/household";
import { TodoService } from "../services/todo";
import { UserSettingsService } from "../services/user-settings";
import { Container } from "./container";
import { Tokens } from "./tokens";

/** The only place that knows which concrete classes implement each dependency. */
export function createContainer(config: AppConfig = readConfig()): Container {
  return new Container()
    .singleton(Tokens.config, () => config)
    .singleton(Tokens.healthRepository, () => new HealthRepository())
    .singleton(Tokens.userRepository, () => new PostgresUserRepository())
    .singleton(Tokens.todoRepository, () => new PostgresTodoRepository())
    .singleton(
      Tokens.todos,
      (c) => new TodoService(c.resolve(Tokens.todoRepository)),
    )
    .singleton(
      Tokens.userSettingsRepository,
      () => new PostgresUserSettingsRepository(),
    )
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
    .singleton(
      Tokens.userSettings,
      (c) => new UserSettingsService(c.resolve(Tokens.userSettingsRepository)),
    )
    .singleton(Tokens.controllers, (c) => [
      new HealthController(c.resolve(Tokens.healthChecker)),
      new AuthController(
        c.resolve(Tokens.auth),
        c.resolve(Tokens.config).cookieSecure,
      ),
      new HouseholdController(c.resolve(Tokens.households)),
      new TodoController(c.resolve(Tokens.todos)),
      new UserSettingsController(c.resolve(Tokens.userSettings)),
    ]);
}
