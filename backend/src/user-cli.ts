import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import { readConfig } from "./config";
import { createPool } from "./db/pool";
import { PostgresUserRepository } from "./repositories/user-repository";
import { AuthService, createUserSchema } from "./services/auth-service";

async function promptPassword(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("An interactive terminal is required for password entry");
  }
  const muted = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const reader = createInterface({ input: process.stdin, output: muted, terminal: true });
  try {
    return await new Promise<string>((resolve, reject) => {
      reader.once("SIGINT", () => reject(new Error("Password entry cancelled")));
      reader.question("", resolve);
      process.stdout.write(prompt);
    });
  } finally {
    reader.close();
    process.stdout.write("\n");
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      "display-name": { type: "string" },
      role: { type: "string", default: "member" },
      "household-id": { type: "string" },
    },
    strict: true,
  });
  const password = await promptPassword("Password (at least 12 characters): ");
  const confirmation = await promptPassword("Confirm password: ");
  if (password !== confirmation) throw new Error("Passwords do not match");
  const parsed = createUserSchema.safeParse({
    email: values.email, displayName: values["display-name"], role: values.role,
    householdId: values["household-id"] ?? null, password,
  });
  if (!parsed.success) throw new Error("Invalid user data (check email, display name, role, household ID and password)");
  const config = readConfig();
  const pool = createPool(config.databaseUrl);
  try {
    await new AuthService(new PostgresUserRepository(pool), config.sessionSecret).createUser(parsed.data);
    console.log("User created");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error && !("code" in error) ? error.message : "Database operation failed";
  console.error(`User creation failed: ${message}`);
  process.exitCode = 1;
});
