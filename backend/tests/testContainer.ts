import type { AppConfig } from "../src/config";
import { createContainer, Tokens } from "../src/container";
import { MockTodoRepository } from "../src/repositories/todo/TodoRepository.mock";

export const testConfig: AppConfig = {
  databaseUrl: "postgres://unused:unused@127.0.0.1:1/unused",
  sessionSecret: "test-secret-with-at-least-32-characters",
  port: 0,
  cookieSecure: false,
};

/** A real composition whose pool is never connected unless a test overrides or uses it. */
export const createTestContainer = (config: Partial<AppConfig> = {}) =>
  createContainer({ ...testConfig, ...config }).singleton(
    Tokens.todoRepository,
    () => new MockTodoRepository(),
  );
