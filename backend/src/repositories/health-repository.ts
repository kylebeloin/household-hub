import type { Pool } from "pg";

export interface HealthRepository {
  checkConnection(): Promise<void>;
}

export class PostgresHealthRepository implements HealthRepository {
  constructor(private readonly pool: Pick<Pool, "query">) {}

  async checkConnection(): Promise<void> {
    const query = { text: "SELECT 1", query_timeout: 3000 };
    await this.pool.query(query);
  }
}
