import { Database, type IDatabaseConnection } from "./Database";

/** Routes repositories to `connection` until `restore()` brings back the real pool. */
export class MockDatabase {
  constructor(connection: Partial<IDatabaseConnection>) {
    Database.use(connection as IDatabaseConnection);
  }

  restore(): Promise<void> {
    return Database.close();
  }
}
