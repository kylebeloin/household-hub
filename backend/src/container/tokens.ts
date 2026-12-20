import type { AppConfig } from "../config";
import type { ICalendarFeedReader } from "../calendar";
import type { SecretBox } from "../crypto";
import type {
  ICalendarEventService,
  ICalendarService,
  ICalendarSubscriptionService,
  IChoreService,
  IGroceryService,
  IHouseholdService,
  IJobDashboardService,
  ITodoService,
  IUserSettingsService,
} from "../controllers";
import type {
  ICalendarEventRepository,
  ICalendarRepository,
  ICalendarSubscriptionRepository,
} from "../repositories/calendar";
import type { IChoreRepository } from "../repositories/chore";
import type { IGroceryRepository } from "../repositories/grocery";
import type { ITodoRepository } from "../repositories/todo";
import type { IHealthRepository } from "../repositories/health";
import type { IHouseholdRepository } from "../repositories/household";
import type {
  IJobDashboardRepository,
  IJobRepository,
} from "../repositories/job";
import type { IUserRepository } from "../repositories/user";
import type { IUserSettingsRepository } from "../repositories/user-settings";
import type { ILogger } from "../logging";
import type { IAuthService } from "../services/auth";
import type { IHealthChecker } from "../services/health";
import type { JobWorker } from "../services/job";
import { Token } from "./container";

export const Tokens = {
  config: new Token<AppConfig>("AppConfig"),
  logger: new Token<ILogger>("ILogger"),
  healthRepository: new Token<IHealthRepository>("IHealthRepository"),
  userRepository: new Token<IUserRepository>("IUserRepository"),
  householdRepository: new Token<IHouseholdRepository>("IHouseholdRepository"),
  userSettingsRepository: new Token<IUserSettingsRepository>(
    "IUserSettingsRepository",
  ),
  healthChecker: new Token<IHealthChecker>("IHealthChecker"),
  auth: new Token<IAuthService>("IAuthService"),
  households: new Token<IHouseholdService>("IHouseholdService"),
  todoRepository: new Token<ITodoRepository>("ITodoRepository"),
  todos: new Token<ITodoService>("ITodoService"),
  groceryRepository: new Token<IGroceryRepository>("IGroceryRepository"),
  groceries: new Token<IGroceryService>("IGroceryService"),
  choreRepository: new Token<IChoreRepository>("IChoreRepository"),
  chores: new Token<IChoreService>("IChoreService"),
  calendarRepository: new Token<ICalendarRepository>("ICalendarRepository"),
  calendars: new Token<ICalendarService>("ICalendarService"),
  calendarEventRepository: new Token<ICalendarEventRepository>(
    "ICalendarEventRepository",
  ),
  calendarEvents: new Token<ICalendarEventService>("ICalendarEventService"),
  secrets: new Token<SecretBox>("SecretBox"),
  calendarFeedReader: new Token<ICalendarFeedReader>("ICalendarFeedReader"),
  calendarSubscriptionRepository: new Token<ICalendarSubscriptionRepository>(
    "ICalendarSubscriptionRepository",
  ),
  calendarSubscriptions: new Token<ICalendarSubscriptionService>(
    "ICalendarSubscriptionService",
  ),
  userSettings: new Token<IUserSettingsService>("IUserSettingsService"),
  jobRepository: new Token<IJobRepository>("IJobRepository"),
  jobWorker: new Token<JobWorker>("JobWorker"),
  jobDashboardRepository: new Token<IJobDashboardRepository>(
    "IJobDashboardRepository",
  ),
  jobDashboard: new Token<IJobDashboardService>("IJobDashboardService"),
  controllers: new Token<object[]>("Controllers"),
} as const;
