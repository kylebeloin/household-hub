import { Database } from "../../db/Database";
import type { IHealthRepository } from "./IHealthRepository";

export class HealthRepository implements IHealthRepository {
  async checkConnection(): Promise<void> {
    const query = { text: "SELECT 1", query_timeout: 3000 };
    await Database.connection.query(query);
  }
}
