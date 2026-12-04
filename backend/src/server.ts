import { createApp } from "./app";
import { readConfig } from "./config";
import { createPool } from "./db/pool";
import { PostgresHealthRepository } from "./repositories/health-repository";
import { PostgresHouseholdRepository } from "./repositories/household-repository";
import { PostgresUserRepository } from "./repositories/user-repository";
import { AuthService } from "./services/auth-service";
import { HealthService } from "./services/health-service";
import { HouseholdService } from "./services/household-service";

const config = readConfig();
const pool = createPool(config.databaseUrl);
const app = createApp(
  new HealthService(new PostgresHealthRepository(pool)),
  new AuthService(new PostgresUserRepository(pool), config.sessionSecret),
  config.cookieSecure,
  new HouseholdService(new PostgresHouseholdRepository(pool)),
);
const port = config.port;

app.listen(port, () => console.log(`Backend listening on port ${port}`));

function shutdown(): void {
  app.close(() => {
    void pool.end().then(() => process.exit(0), () => process.exit(1));
  });
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
