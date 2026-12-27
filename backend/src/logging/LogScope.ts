import { AsyncLocalStorage } from "node:async_hooks";
import type { LogFields } from "./ILogger";

export function roundMs(durationMs: number): number {
  return Math.round(durationMs * 10) / 10;
}

/**
 * The unit of work being logged: one HTTP request or one job run. Its
 * correlation fields appear on every event written inside it, and its
 * annotations accumulate into the unit's single canonical event.
 */
export class LogScope {
  private static readonly storage = new AsyncLocalStorage<LogScope>();
  private readonly fields: Record<string, unknown> = {};

  private constructor(readonly correlation: LogFields) {}

  static run<T>(correlation: LogFields, work: (scope: LogScope) => T): T {
    const scope = new LogScope(correlation);
    return LogScope.storage.run(scope, () => work(scope));
  }

  static get current(): LogScope | undefined {
    return LogScope.storage.getStore();
  }

  /** The request that started the current unit of work, carried into jobs it enqueues. */
  static get requestId(): string | undefined {
    const id = LogScope.current?.correlation["request.id"];
    return typeof id === "string" ? id : undefined;
  }

  /** Adds fields to the current unit's canonical event; does nothing outside a scope. */
  static annotate(fields: LogFields): void {
    LogScope.current?.annotate(fields);
  }

  annotate(fields: LogFields): void {
    Object.assign(this.fields, fields);
  }

  /** Accumulates `{name}.count` and `{name}.duration_ms`. */
  time(name: string, durationMs: number): void {
    const countKey = `${name}.count`;
    const durationKey = `${name}.duration_ms`;
    this.fields[countKey] = ((this.fields[countKey] as number) ?? 0) + 1;
    this.fields[durationKey] = roundMs(
      ((this.fields[durationKey] as number) ?? 0) + durationMs,
    );
  }

  get annotations(): LogFields {
    return { ...this.fields };
  }
}
