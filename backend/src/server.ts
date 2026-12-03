import { createApp } from "./app";
import { createPool } from "./db/pool";
import { PostgresHealthRepository } from "./repositories/health-repository";
import { HealthService } from "./services/health-service";

const pool = createPool();
const app = createApp(new HealthService(new PostgresHealthRepository(pool)));
const port = Number(process.env.PORT ?? "3000");

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error("PORT must be an integer between 0 and 65535");
}

app.listen(port, () => console.log(`Backend listening on port ${port}`));

function shutdown(): void {
  app.close(() => {
    void pool.end().then(() => process.exit(0), () => process.exit(1));
  });
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
