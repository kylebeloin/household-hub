import { readConfig } from "./config";
import { createContainer, Tokens, type Container } from "./container";
import { Database } from "./db/Database";
import {
  createLogger,
  exceptionFields,
  type ILogger,
  type ServiceName,
} from "./logging";
import { tryCatch } from "./utils/tryCatch";

/**
 * Starts a process: reads the configuration, builds the container and its
 * logger, and makes a crash end in one `process.crash` event rather than a
 * bare stack trace. Exits when the configuration is invalid.
 */
export function bootstrap(service: ServiceName): {
  container: Container;
  logger: ILogger;
} {
  const [config, configError] = tryCatch(() => readConfig());
  if (configError) {
    createLogger({ service }).fatal("process.config_invalid", {
      "exception.message": configError.message,
    });
    process.exit(1);
  }
  const container = createContainer(config, service);
  const logger = container.resolve(Tokens.logger);
  Database.useLogger(logger);
  // Also receives unhandled rejections, which Node rethrows by default.
  process.on("uncaughtException", (error, origin) => {
    logger.fatal("process.crash", {
      "exception.origin": origin,
      ...exceptionFields(error),
    });
    process.exit(1);
  });
  return { container, logger };
}

export function processStartFields(): Record<string, unknown> {
  return {
    "process.pid": process.pid,
    "process.runtime.version": process.version,
    "process.runtime.temporal": "Temporal" in globalThis,
  };
}

/** Stops cleanly on SIGTERM or SIGINT and logs why the process ended. */
export function shutdownOnSignal(
  container: Container,
  logger: ILogger,
  stop: () => Promise<void> = () => Promise.resolve(),
): void {
  const shutdown = (signal: NodeJS.Signals) => {
    logger.info("process.stop", {
      "process.signal": signal,
      "process.uptime_s": Math.round(process.uptime()),
    });
    void tryCatch(async () => {
      await stop();
      await container.dispose();
      await Database.close();
    }).then(([, error]) => {
      if (error) logger.error("process.stop_failed", exceptionFields(error));
      process.exit(error ? 1 : 0);
    });
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
