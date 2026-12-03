import { createPool } from "./pool";
import { migrate } from "./migrate";

async function main(): Promise<void> {
  const pool = createPool();
  try {
    await migrate(pool);
    console.log("Migrations applied");
  } finally {
    await pool.end();
  }
}

main().catch(() => {
  console.error("Migration failed");
  process.exitCode = 1;
});
