import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import { readConfig } from "./config";
import { createContainer, Tokens, type Container } from "./container";
import { Database } from "./db/Database";
import { LogScope, ServiceName } from "./logging";
import {
  AuthService,
  createUserSchema,
  emailSchema,
  passwordSchema,
} from "./services/auth";

async function promptPassword(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("An interactive terminal is required for password entry");
  }
  const muted = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const reader = createInterface({
    input: process.stdin,
    output: muted,
    terminal: true,
  });
  try {
    return await new Promise<string>((resolve, reject) => {
      reader.once("SIGINT", () =>
        reject(new Error("Password entry cancelled")),
      );
      reader.question("", resolve);
      process.stdout.write(prompt);
    });
  } finally {
    reader.close();
    process.stdout.write("\n");
  }
}

/**
 * Runs an operator command in its own log scope and writes one `cli.run`
 * audit event with the security events it recorded.
 */
async function audited(
  command: string,
  work: (container: Container) => Promise<void>,
): Promise<void> {
  const container = createContainer(readConfig(), ServiceName.cli);
  const logger = container.resolve(Tokens.logger);
  try {
    await LogScope.run({}, async (scope) => {
      try {
        await work(container);
      } finally {
        logger.info("cli.run", {
          "cli.command": command,
          ...scope.annotations,
        });
      }
    });
  } finally {
    await container.dispose();
    await Database.close();
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      "display-name": { type: "string" },
      role: { type: "string", default: "member" },
      "household-id": { type: "string" },
      reset: { type: "boolean", default: false },
    },
    strict: true,
  });
  const password = await promptPassword("Password (at least 12 characters): ");
  const confirmation = await promptPassword("Confirm password: ");
  if (password !== confirmation) throw new Error("Passwords do not match");
  if (values.reset) {
    const email = emailSchema.safeParse(values.email);
    if (!email.success || !passwordSchema.safeParse(password).success)
      throw new Error("Invalid email or password");
    await audited("user.reset_password", async (container) => {
      if (
        !(await container
          .resolve(AuthService)
          .resetPassword(email.data, password))
      )
        throw new Error("User not found");
    });
    console.log("Password reset; all sessions revoked");
    return;
  }
  const parsed = createUserSchema.safeParse({
    email: values.email,
    displayName: values["display-name"],
    role: values.role,
    householdId: values["household-id"] ?? null,
    password,
  });
  if (!parsed.success)
    throw new Error(
      "Invalid user data (check email, display name, role, household ID and password)",
    );
  await audited("user.create", async (container) => {
    await container.resolve(AuthService).createUser(parsed.data);
  });
  console.log("User created");
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error && !("code" in error)
      ? error.message
      : "Database operation failed";
  console.error(`User creation failed: ${message}`);
  process.exitCode = 1;
});
