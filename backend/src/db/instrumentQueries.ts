import { performance } from "node:perf_hooks";
import type { PoolClient } from "pg";
import { LogScope, roundMs, type ILogger } from "../logging";

type QueryFunction = (...args: unknown[]) => unknown;

/**
 * OpenTelemetry's low-cardinality `db.query.summary`, such as `SELECT users`:
 * the statement keyword and first table, never values.
 */
export function querySummary(text: unknown): string | undefined {
  if (typeof text !== "string") return undefined;
  const operation = /^\s*([a-z]+)/i.exec(text)?.[1]?.toUpperCase();
  const table = /\b(?:from|into|update|join)\s+([a-z_][\w.]*)/i.exec(text)?.[1];
  return [operation, table].filter(Boolean).join(" ") || undefined;
}

/**
 * Times every query on `client` into the current `LogScope` (`db.query.count`,
 * `db.query.duration_ms`) and warns on slow ones. The scope is captured when
 * the query starts because pg's callbacks run outside the caller's async context.
 */
export function instrumentQueries(
  client: PoolClient,
  logger: ILogger,
  slowMs = 250,
): void {
  const original = client.query.bind(client) as QueryFunction;
  const instrumented: QueryFunction = (...args) => {
    const [first] = args;
    if (typeof first === "object" && first !== null && "submit" in first) {
      return original(...args);
    }
    const scope = LogScope.current;
    const started = performance.now();
    const finish = () => {
      const durationMs = performance.now() - started;
      scope?.time("db.query", durationMs);
      if (durationMs < slowMs) return;
      const text =
        typeof first === "string"
          ? first
          : (first as { text?: unknown } | null)?.text;
      const summary = querySummary(text);
      logger.warn("db.query.slow", {
        ...scope?.correlation,
        ...(summary && {
          "db.query.summary": summary,
          "db.operation.name": summary.split(" ")[0],
        }),
        duration_ms: roundMs(durationMs),
      });
    };
    const callback = args.at(-1);
    if (typeof callback === "function") {
      return original(...args.slice(0, -1), (...results: unknown[]) => {
        finish();
        return (callback as QueryFunction)(...results);
      });
    }
    const result = original(...args);
    return result instanceof Promise ? result.finally(finish) : result;
  };
  (client as unknown as { query: QueryFunction }).query = instrumented;
}
