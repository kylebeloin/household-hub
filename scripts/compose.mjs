import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findContainerEngine, noEngineMessage } from "./containerEngine.mjs";

// Runs `<engine> compose <args>` with whichever engine is running, so the npm scripts work with Docker or Podman.
const engine = findContainerEngine();
if (!engine) {
  console.error(noEngineMessage);
  process.exit(1);
}

const result = spawnSync(engine, ["compose", ...process.argv.slice(2)], {
  cwd: fileURLToPath(new URL("../", import.meta.url)),
  stdio: "inherit",
});
process.exit(result.status ?? 1);
