import type { AppConfig } from "../config";
import type { IHouseholdService } from "../controllers";
import type { IHealthRepository } from "../repositories/health";
import type { IHouseholdRepository } from "../repositories/household";
import type { IUserRepository } from "../repositories/user";
import type { IAuthService, IHealthChecker } from "../types";
import { Token } from "./container";

export const Tokens = {
  config: new Token<AppConfig>("AppConfig"),
  healthRepository: new Token<IHealthRepository>("IHealthRepository"),
  userRepository: new Token<IUserRepository>("IUserRepository"),
  householdRepository: new Token<IHouseholdRepository>("IHouseholdRepository"),
  healthChecker: new Token<IHealthChecker>("IHealthChecker"),
  auth: new Token<IAuthService>("IAuthService"),
  households: new Token<IHouseholdService>("IHouseholdService"),
  controllers: new Token<object[]>("Controllers"),
} as const;
