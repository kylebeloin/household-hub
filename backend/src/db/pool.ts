import { Pool } from "pg";

export function createPool(databaseUrl: string): Pool {
  const pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 3000,
    query_timeout: 3000,
  });
  // Idle client failures must not crash the process or expose connection details.
  pool.on("error", () => {});
  return pool;
}
