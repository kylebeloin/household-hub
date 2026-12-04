import { DatabaseService, type IDatabaseConnection } from "./DatabaseService";

/** Routes repositories to `connection`; call the returned function to restore the real pool. */
export function mockDatabaseConnection(
  connection: Partial<IDatabaseConnection>,
): () => Promise<void> {
  DatabaseService.use(connection as IDatabaseConnection);
  return () => DatabaseService.close();
}
