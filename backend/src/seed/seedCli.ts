import { createContainer, Tokens } from "../container";
import { Database } from "../db/Database";
import { AuthService } from "../services/auth";
import { seedHousehold, seedEmailDomain, seedPassword } from "./seedHousehold";

const resetSql = {
  households: `DELETE FROM households WHERE id IN (
    SELECT household_id FROM users WHERE email LIKE '%@' || $1)`,
  users: `DELETE FROM users WHERE email LIKE '%@' || $1`,
  existing: `SELECT 1 FROM users WHERE email LIKE '%@' || $1 LIMIT 1`,
};

async function main(): Promise<void> {
  const reset = process.argv.includes("--reset");
  // For scripts that need seed data but must not replace it, such as the end-to-end tests.
  const ifMissing = process.argv.includes("--if-missing");
  const db = Database.connection;
  if (reset) {
    await db.query(resetSql.households, [seedEmailDomain]);
    await db.query(resetSql.users, [seedEmailDomain]);
  } else if ((await db.query(resetSql.existing, [seedEmailDomain])).rowCount) {
    if (ifMissing) {
      console.log("Seed data already exists; leaving it unchanged");
      await Database.close();
      return;
    }
    throw new Error("Seed data already exists; run with --reset to replace it");
  }
  const container = createContainer();
  try {
    const summary = await seedHousehold({
      auth: container.resolve(AuthService),
      households: container.resolve(Tokens.households),
      userSettings: container.resolve(Tokens.userSettings),
      calendars: container.resolve(Tokens.calendars),
      calendarEvents: container.resolve(Tokens.calendarEvents),
      todos: container.resolve(Tokens.todos),
      groceries: container.resolve(Tokens.groceries),
      chores: container.resolve(Tokens.chores),
      db,
    });
    console.log(summary);
    console.log(
      `Sign in as any of ${summary.emails.join(", ")} with password "${seedPassword}"`,
    );
  } finally {
    await container.dispose();
    await Database.close();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error
      ? error.message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]")
      : "Unknown error";
  console.error(`Seeding failed: ${message}`);
  process.exitCode = 1;
});
