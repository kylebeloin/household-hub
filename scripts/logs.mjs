import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findContainerEngine, noEngineMessage } from "./containerEngine.mjs";

const engine = findContainerEngine();
if (!engine) {
  console.error(noEngineMessage);
  process.exit(1);
}

const services = process.argv.slice(2);
const child = spawn(
  engine,
  ["compose", "logs", "--follow", "--no-log-prefix", ...services],
  {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    stdio: "inherit",
  },
);
child.on("error", (error) => {
  console.error(`Could not follow application logs: ${error.message}`);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = signal ? 1 : (code ?? 1);
});
