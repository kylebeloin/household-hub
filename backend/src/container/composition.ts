import { hostname } from "node:os";
import { IcsFeedReader } from "../calendar";
import { readConfig, type AppConfig } from "../config";
import {
  AuthController,
  CalendarController,
  CalendarEventController,
  CalendarSubscriptionController,
  ChoreController,
  ClientLogsController,
  GroceryController,
  HealthController,
  HouseholdController,
  JobController,
  TodoController,
  UserSettingsController,
} from "../controllers";
import {
  PostgresCalendarEventRepository,
  PostgresCalendarRepository,
  PostgresCalendarSubscriptionRepository,
} from "../repositories/calendar";
import { PostgresChoreRepository } from "../repositories/chore";
import { PostgresGroceryRepository } from "../repositories/grocery";
import { HealthRepository } from "../repositories/health";
import { PostgresHouseholdRepository } from "../repositories/household";
import {
  PostgresJobDashboardRepository,
  PostgresJobRepository,
} from "../repositories/job";
import { PostgresTodoRepository } from "../repositories/todo";
import { PostgresUserRepository } from "../repositories/user";
import { PostgresUserSettingsRepository } from "../repositories/user-settings";
import { AuthService } from "../services/auth";
import {
  CalendarEventService,
  CalendarService,
  CalendarSubscriptionService,
  SyncCalendarSubscriptionsHandler,
} from "../services/calendar";
import { SecretBox } from "../crypto";
import { createLogger, ServiceName } from "../logging";
import { ChoreService } from "../services/chore";
import { GroceryService } from "../services/grocery";
import { HealthService } from "../services/health";
import { HouseholdService } from "../services/household";
import {
  JobDashboardService,
  JobRunner,
  JobScheduler,
  JobWorker,
  PruneJobsHandler,
} from "../services/job";
import { TodoService } from "../services/todo";
import { UserSettingsService } from "../services/user-settings";
import { Container } from "./container";
import { Tokens } from "./tokens";

const minute = 60_000;
const jobSettings = {
  batchSize: 5,
  pollMs: 5_000,
  scheduleEveryMs: minute,
  handlerTimeoutMs: 5 * minute,
  lockTimeoutMs: 15 * minute,
  pruneEveryMs: 24 * 60 * minute,
  calendarSyncEveryMs: 60 * minute,
} as const;

/** The only place that knows which concrete classes implement each dependency. */
export function createContainer(
  config: AppConfig = readConfig(),
  service: ServiceName = ServiceName.api,
): Container {
  return new Container()
    .singleton(Tokens.config, () => config)
    .singleton(Tokens.logger, () =>
      createLogger({
        service,
        level: config.logLevel,
        format: config.logFormat,
        version: config.appVersion,
      }),
    )
    .singleton(Tokens.healthRepository, () => new HealthRepository())
    .singleton(Tokens.userRepository, () => new PostgresUserRepository())
    .singleton(Tokens.todoRepository, () => new PostgresTodoRepository())
    .singleton(
      Tokens.todos,
      (c) => new TodoService(c.resolve(Tokens.todoRepository)),
    )
    .singleton(Tokens.groceryRepository, () => new PostgresGroceryRepository())
    .singleton(
      Tokens.groceries,
      (c) => new GroceryService(c.resolve(Tokens.groceryRepository)),
    )
    .singleton(Tokens.choreRepository, () => new PostgresChoreRepository())
    .singleton(
      Tokens.chores,
      (c) => new ChoreService(c.resolve(Tokens.choreRepository)),
    )
    .singleton(
      Tokens.calendarRepository,
      () => new PostgresCalendarRepository(),
    )
    .singleton(
      Tokens.calendars,
      (c) => new CalendarService(c.resolve(Tokens.calendarRepository)),
    )
    .singleton(
      Tokens.calendarEventRepository,
      () => new PostgresCalendarEventRepository(),
    )
    .singleton(
      Tokens.calendarEvents,
      (c) =>
        new CalendarEventService(c.resolve(Tokens.calendarEventRepository)),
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
    .singleton(Tokens.jobRepository, () => new PostgresJobRepository())
    .singleton(
      Tokens.secrets,
      (c) => new SecretBox(c.resolve(Tokens.config).credentialsKey),
    )
    .singleton(Tokens.calendarFeedReader, () => new IcsFeedReader())
    .singleton(
      Tokens.calendarSubscriptionRepository,
      () => new PostgresCalendarSubscriptionRepository(),
    )
    .singleton(
      CalendarSubscriptionService,
      (c) =>
        new CalendarSubscriptionService(
          c.resolve(Tokens.calendarSubscriptionRepository),
          c.resolve(Tokens.calendarFeedReader),
          c.resolve(Tokens.secrets),
          c.resolve(Tokens.logger),
        ),
    )
    .singleton(Tokens.calendarSubscriptions, (c) =>
      c.resolve(CalendarSubscriptionService),
    )
    .singleton(
      Tokens.jobWorker,
      (c) => {
        const repository = c.resolve(Tokens.jobRepository);
        const logger = c.resolve(Tokens.logger);
        const prune = new PruneJobsHandler(repository);
        const calendarSync = new SyncCalendarSubscriptionsHandler(
          c.resolve(CalendarSubscriptionService),
        );
        return new JobWorker(
          new JobRunner(
            repository,
            [prune, calendarSync],
            {
              workerId: `${hostname()}:${process.pid}`,
              batchSize: jobSettings.batchSize,
              handlerTimeoutMs: jobSettings.handlerTimeoutMs,
              lockTimeoutMs: jobSettings.lockTimeoutMs,
            },
            logger,
          ),
          new JobScheduler(
            repository,
            [
              { kind: prune.kind, everyMs: jobSettings.pruneEveryMs },
              {
                kind: calendarSync.kind,
                everyMs: jobSettings.calendarSyncEveryMs,
              },
            ],
            logger,
          ),
          {
            pollMs: jobSettings.pollMs,
            scheduleEveryMs: jobSettings.scheduleEveryMs,
          },
          logger,
        );
      },
      { dispose: (worker) => worker.stop() },
    )
    .singleton(
      Tokens.jobDashboardRepository,
      () => new PostgresJobDashboardRepository(),
    )
    .singleton(
      Tokens.jobDashboard,
      (c) => new JobDashboardService(c.resolve(Tokens.jobDashboardRepository)),
    )
    .singleton(Tokens.controllers, (c) => [
      new HealthController(c.resolve(Tokens.healthChecker)),
      new ClientLogsController(
        c.resolve(Tokens.logger),
        c.resolve(Tokens.auth),
      ),
      new AuthController(
        c.resolve(Tokens.auth),
        c.resolve(Tokens.config).cookieSecure,
      ),
      new HouseholdController(c.resolve(Tokens.households)),
      new TodoController(c.resolve(Tokens.todos)),
      new GroceryController(c.resolve(Tokens.groceries)),
      new ChoreController(c.resolve(Tokens.chores)),
      new CalendarController(c.resolve(Tokens.calendars)),
      new CalendarEventController(c.resolve(Tokens.calendarEvents)),
      new CalendarSubscriptionController(
        c.resolve(Tokens.calendarSubscriptions),
      ),
      new UserSettingsController(c.resolve(Tokens.userSettings)),
      new JobController(c.resolve(Tokens.jobDashboard)),
    ]);
}
