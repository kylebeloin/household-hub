import { spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { findContainerEngine, noEngineMessage } from "./containerEngine.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--debug")) {
  console.error("Usage: npm run dev [-- --debug]");
  process.exit(1);
}

const engine = findContainerEngine();
if (!engine) {
  console.error(noEngineMessage);
  process.exit(1);
}

const composeArgs = ["compose"];
if (args[0] === "--debug") {
  composeArgs.push("-f", "compose.yaml", "-f", "scripts/compose.debug.yaml");
}
const up = spawnSync(
  engine,
  [...composeArgs, "up", "-d", "--wait", "--force-recreate"],
  {
    cwd: root,
    stdio: "inherit",
  },
);
if (up.status !== 0) {
  console.error(
    "Compose startup failed. Check the output above and run npm run dev:logs for details.",
  );
  process.exit(up.status || 1);
}

const deadline = Date.now() + 60_000;
while (Date.now() < deadline) {
  try {
    const response = await fetch("http://127.0.0.1:5173/api/health", {
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok && (await response.json()).database === "ok") {
      console.log("Household Hub is ready at http://localhost:5173");
      console.log(
        "Follow logs with npm run dev:logs; stop containers with npm run dev:down.",
      );
      process.exit(0);
    }
  } catch {
    // The frontend or its API proxy may still be starting.
  }
  await delay(1000);
}

console.error(
  "The frontend did not become ready. Run npm run dev:logs for details.",
);
process.exit(1);
