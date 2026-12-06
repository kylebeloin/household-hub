import type { AppConfig } from "../config";
import type { IHouseholdService, IUserSettingsService } from "../controllers";
import type { IHealthRepository } from "../repositories/health";
import type { IHouseholdRepository } from "../repositories/household";
import type { IUserRepository } from "../repositories/user";
import type { IUserSettingsRepository } from "../repositories/user-settings";
import type { IAuthService } from "../services/auth";
import type { IHealthChecker } from "../services/health";
import { Token } from "./container";

export const Tokens = {
  config: new Token<AppConfig>("AppConfig"),
  healthRepository: new Token<IHealthRepository>("IHealthRepository"),
  userRepository: new Token<IUserRepository>("IUserRepository"),
  householdRepository: new Token<IHouseholdRepository>("IHouseholdRepository"),
  userSettingsRepository: new Token<IUserSettingsRepository>(
    "IUserSettingsRepository",
  ),
  healthChecker: new Token<IHealthChecker>("IHealthChecker"),
  auth: new Token<IAuthService>("IAuthService"),
  households: new Token<IHouseholdService>("IHouseholdService"),
  userSettings: new Token<IUserSettingsService>("IUserSettingsService"),
  controllers: new Token<object[]>("Controllers"),
} as const;
