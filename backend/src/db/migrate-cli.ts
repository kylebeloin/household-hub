import { createPool } from "./pool";
import { migrate } from "./migrate";
import { readConfig } from "../config";

async function main(): Promise<void> {
  const pool = createPool(readConfig().databaseUrl);
  try {
    await migrate(pool);
    console.log("Migrations applied");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error
      ? error.message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]")
      : "Unknown error";
  console.error(`Migration failed: ${message}`);
  process.exitCode = 1;
});
