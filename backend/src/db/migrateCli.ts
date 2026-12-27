import { performance } from "node:perf_hooks";
import { bootstrap } from "../bootstrap";
import { Tokens } from "../container";
import { exceptionFields, roundMs } from "../logging";
import { tryCatch } from "../utils/tryCatch";
import { migrate } from "./migrate";
import { createPool } from "./pool";

async function main(): Promise<void> {
  const { container, logger } = bootstrap("migrate");
  const pool = createPool(container.resolve(Tokens.config).databaseUrl, logger);
  const started = performance.now();
  const [, error] = await tryCatch(() => migrate(pool));
  await pool.end();
  const duration_ms = roundMs(performance.now() - started);
  if (error) {
    logger.error("db.migrate.failed", {
      duration_ms,
      ...exceptionFields(error),
    });
    process.exitCode = 1;
    return;
  }
  logger.info("db.migrate.complete", { duration_ms });
}

void main();
