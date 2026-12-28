import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isReady, waitForReady } from "./waitForReady.mjs";

/**
 * Runs the Playwright tests against the dev stack, preparing it first: starts
 * it when it is down, otherwise restarts the frontend container (Vite in a
 * Podman machine can miss host edits and serve stale modules), seeds data
 * when there is none, and installs the e2e packages and Chromium. Arguments
 * pass through to `playwright test`. With `E2E_BASE_URL` set, or with
 * `--no-stack` for specs that mock the API, the stack is left alone.
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const e2eDir = fileURLToPath(new URL("../e2e/", import.meta.url));
const playwrightCli = `${e2eDir}node_modules/@playwright/test/cli.js`;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    ...options,
  });
  return result.status ?? 1;
}

function step(label, command, args, options) {
  console.log(`\n> ${label}`);
  const status = run(command, args, options);
  if (status !== 0) {
    console.error(`${label} failed.`);
    process.exit(status);
  }
}

const compose = (...args) => [`${root}scripts/compose.mjs`, ...args];
const args = process.argv.slice(2);
const noStack = args.includes("--no-stack");
const playwrightArgs = args.filter((arg) => arg !== "--no-stack");

if (!process.env.E2E_BASE_URL && !noStack) {
  if (await isReady()) {
    step(
      "Restarting the frontend container",
      process.execPath,
      compose("restart", "frontend"),
    );
    console.log("\n> Waiting for the frontend");
    if (!(await waitForReady(120_000))) {
      console.error(
        "The frontend did not become ready. Run npm run dev:logs for details.",
      );
      process.exit(1);
    }
  } else {
    step("Starting the dev stack", process.execPath, [
      `${root}scripts/dev.mjs`,
    ]);
  }
  step(
    "Seeding data if missing",
    process.execPath,
    compose("exec", "-T", "api", "npm", "run", "seed", "--", "--if-missing"),
  );
}

if (!existsSync(playwrightCli)) {
  step("Installing e2e packages", "npm", ["ci"], {
    cwd: e2eDir,
    shell: process.platform === "win32",
  });
}
step("Installing Chromium", process.execPath, [
  playwrightCli,
  "install",
  "chromium",
]);

process.exit(
  run(process.execPath, [playwrightCli, "test", ...playwrightArgs], {
    cwd: e2eDir,
  }),
);
