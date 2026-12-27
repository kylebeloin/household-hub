import { Pool } from "pg";
import { exceptionFields, type ILogger } from "../logging";
import { instrumentQueries } from "./instrumentQueries";

export function createPool(databaseUrl: string, logger?: ILogger): Pool {
  const pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 3000,
    query_timeout: 3000,
  });
  // An idle client failing (say, Postgres restarting) must not crash the process; the pool replaces it.
  pool.on("error", (error) => {
    logger?.warn("db.pool.error", exceptionFields(error));
  });
  if (logger) {
    pool.on("connect", (client) => instrumentQueries(client, logger));
  }
  return pool;
}
