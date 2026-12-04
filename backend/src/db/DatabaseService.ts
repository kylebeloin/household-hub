import type { Pool } from "pg";
import { readConfig } from "../config";
import { createPool } from "./pool";

/** The part of `Pool` that repositories use. */
export type IDatabaseConnection = Pick<Pool, "query" | "connect">;

/**
 * Shared database access for repositories. The pool is created from the
 * configuration on first use.
 */
class DatabaseServiceImplementation {
  private static instance: DatabaseServiceImplementation | null = null;
  private current: IDatabaseConnection | null = null;
  private owned: Pool | null = null;

  private constructor() {}

  static getInstance(): DatabaseServiceImplementation {
    DatabaseServiceImplementation.instance ??=
      new DatabaseServiceImplementation();
    return DatabaseServiceImplementation.instance;
  }

  get connection(): IDatabaseConnection {
    if (!this.current) {
      this.owned = createPool(readConfig().databaseUrl);
      this.current = this.owned;
    }
    return this.current;
  }

  /** Replaces the connection; the caller keeps ownership of what it passes in. */
  use(connection: IDatabaseConnection): void {
    this.current = connection;
  }

  /** Ends the pool this service created and forgets any replaced connection. */
  async close(): Promise<void> {
    const pool = this.owned;
    this.owned = null;
    this.current = null;
    await pool?.end();
  }
}

export const DatabaseService = DatabaseServiceImplementation.getInstance();
