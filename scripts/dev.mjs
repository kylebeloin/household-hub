import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findContainerEngine, noEngineMessage } from "./containerEngine.mjs";
import { devUrl, waitForReady } from "./waitForReady.mjs";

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

if (await waitForReady()) {
  console.log(`Household Hub is ready at ${devUrl}`);
  console.log(
    "Follow logs with npm run dev:logs; stop containers with npm run dev:down.",
  );
  process.exit(0);
}

console.error(
  "The frontend did not become ready. Run npm run dev:logs for details.",
);
process.exit(1);
