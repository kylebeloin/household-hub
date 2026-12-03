import { Pool } from "pg";

export function createPool(): Pool {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 3000,
  });
  // Idle client failures must not crash the process or expose connection details.
  pool.on("error", () => {});
  return pool;
}
