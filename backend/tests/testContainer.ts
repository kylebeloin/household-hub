import type { AppConfig } from "../src/config";
import { createContainer } from "../src/container";

export const testConfig: AppConfig = {
  databaseUrl: "postgres://unused:unused@127.0.0.1:1/unused",
  sessionSecret: "test-secret-with-at-least-32-characters",
  credentialsKey: "0".repeat(64),
  port: 0,
  cookieSecure: false,
  trustProxyHops: 0,
};

/** A real composition whose pool is never connected unless a test overrides or uses it. */
export const createTestContainer = (config: Partial<AppConfig> = {}) =>
  createContainer({ ...testConfig, ...config });
