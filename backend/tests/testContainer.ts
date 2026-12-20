import type { AppConfig } from "../src/config";
import { createContainer, Tokens } from "../src/container";
import { MockLogger } from "../src/logging/Logger.mock";

export const testConfig: AppConfig = {
  databaseUrl: "postgres://unused:unused@127.0.0.1:1/unused",
  sessionSecret: "test-secret-with-at-least-32-characters",
  credentialsKey: "0".repeat(64),
  port: 0,
  cookieSecure: false,
  trustProxyHops: 0,
  logLevel: "debug",
  logFormat: "json",
  appVersion: "test",
};

/**
 * A real composition whose pool is never connected unless a test overrides or
 * uses it. Logs go to a `MockLogger`; register another to assert on them.
 */
export const createTestContainer = (config: Partial<AppConfig> = {}) =>
  createContainer({ ...testConfig, ...config }).singleton(
    Tokens.logger,
    () => new MockLogger(),
  );
