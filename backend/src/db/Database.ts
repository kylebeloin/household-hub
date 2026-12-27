import type { Pool } from "pg";
import { readConfig } from "../config";
import type { ILogger } from "../logging";
import { createPool } from "./pool";

/** The part of `Pool` that repositories use. */
export type IDatabaseConnection = Pick<Pool, "query" | "connect">;

/**
 * Shared database access for repositories. The pool is created from the
 * configuration on first use.
 */
class DatabaseInternal {
  private static instance: DatabaseInternal | null = null;
  private current: IDatabaseConnection | null = null;
  private owned: Pool | null = null;
  private logger: ILogger | undefined;

  private constructor() {}

  static getInstance(): DatabaseInternal {
    DatabaseInternal.instance ??= new DatabaseInternal();
    return DatabaseInternal.instance;
  }

  get connection(): IDatabaseConnection {
    if (!this.current) {
      this.owned = createPool(readConfig().databaseUrl, this.logger);
      this.current = this.owned;
    }
    return this.current;
  }

  /** Logs pool errors and slow queries for the pool created after this call. */
  useLogger(logger: ILogger): void {
    this.logger = logger;
  }

  /** Replaces the connection; the caller keeps ownership of what it passes in. */
  use(connection: IDatabaseConnection): void {
    this.current = connection;
  }

  /** Ends the pool created here and forgets any replaced connection. */
  async close(): Promise<void> {
    const pool = this.owned;
    this.owned = null;
    this.current = null;
    await pool?.end();
  }
}

export const Database = DatabaseInternal.getInstance();
