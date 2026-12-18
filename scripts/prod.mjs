import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  rmSync,
  statSync,
} from "node:fs";
import { relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { findContainerEngine, noEngineMessage } from "./containerEngine.mjs";

/**
 * Production database backups and deploys:
 *   backup            dump the database to backups/
 *   deploy            back up, then rebuild, migrate and start the stack
 *   restore <file>    back up, then replace the database with <file> and
 *                     restart the stack from the checked-out code (--yes skips the prompt)
 */
const usage =
  "Usage: node scripts/prod.mjs backup | deploy | restore <file> [--yes]";
const root = fileURLToPath(new URL("../", import.meta.url));
const backupDir = `${root}backups/`;
const composeArgs = [
  "compose",
  "-f",
  "compose.prod.yaml",
  "--env-file",
  ".env.production",
];
// Single quotes: the variables expand inside the db container, not here.
const dumpCommand = 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"';
const restoreCommand =
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --single-transaction';

const [command, ...rest] = process.argv.slice(2);
if (!["backup", "deploy", "restore"].includes(command)) fail(usage);
if (!existsSync(`${root}.env.production`)) {
  fail("Missing .env.production. Copy .env.production.example and fill it in.");
}
const engine = findContainerEngine();
if (!engine) fail(noEngineMessage);

function fail(message) {
  console.error(message);
  process.exit(1);
}

function compose(args, stdio = "inherit") {
  return (
    spawnSync(engine, [...composeArgs, ...args], { cwd: root, stdio }).status ??
    1
  );
}

function step(label, args, stdio) {
  console.log(`\n> ${label}`);
  if (compose(args, stdio) !== 0) fail(`${label} failed.`);
}

function backup() {
  step("Starting the database", ["up", "-d", "--wait", "db"]);
  mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = `${backupDir}household-hub-${stamp}.dump`;
  console.log("\n> Backing up the database");
  // Owner-only: the dump contains password hashes.
  const output = openSync(file, "w", 0o600);
  const exitCode = compose(
    ["exec", "-T", "db", "sh", "-c", dumpCommand],
    ["ignore", output, "inherit"],
  );
  closeSync(output);
  if (exitCode !== 0 || statSync(file).size === 0) {
    rmSync(file, { force: true });
    fail("Backup failed.");
  }
  console.log(`Backup written to ${relative(root, file)}`);
  return file;
}

async function confirm(file) {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await prompt.question(
    `Replace the production database with ${file}? Type "restore" to continue: `,
  );
  prompt.close();
  return answer.trim() === "restore";
}

async function restore(file, confirmed) {
  if (!file) fail(usage);
  const source = resolve(process.cwd(), file);
  if (!existsSync(source)) fail(`No such backup: ${file}`);
  if (!confirmed && !(await confirm(file))) fail("Restore cancelled.");
  backup();
  step("Stopping the API", ["stop", "api"]);
  const input = openSync(source, "r");
  console.log(`\n> Restoring ${file}`);
  const exitCode = compose(
    ["exec", "-T", "db", "sh", "-c", restoreCommand],
    [input, "inherit", "inherit"],
  );
  closeSync(input);
  if (exitCode !== 0) {
    console.error("Restore failed; the database was left unchanged.");
  }
  step("Rebuilding, migrating and starting", ["up", "-d", "--build", "--wait"]);
  process.exit(exitCode);
}

if (command === "backup") backup();
if (command === "deploy") {
  backup();
  step("Rebuilding, migrating and starting", ["up", "-d", "--build", "--wait"]);
}
if (command === "restore") {
  await restore(
    rest.find((argument) => argument !== "--yes"),
    rest.includes("--yes"),
  );
}
