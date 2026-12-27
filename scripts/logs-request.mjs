import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { findContainerEngine, noEngineMessage } from "./containerEngine.mjs";

const requestId = process.argv[2];
if (!requestId || !/^[A-Za-z0-9-]{8,64}$/.test(requestId)) {
  console.error("Usage: npm run logs:request -- <request-id-or-reference>");
  process.exit(2);
}

const engine = findContainerEngine();
if (!engine) {
  console.error(noEngineMessage);
  process.exit(1);
}

const child = spawn(
  engine,
  [
    "compose",
    "logs",
    "--follow",
    "--no-log-prefix",
    "--since",
    "14d",
    "api",
    "worker",
    "frontend",
  ],
  {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    stdio: ["ignore", "pipe", "inherit"],
  },
);
const lines = createInterface({ input: child.stdout });
lines.on("line", (line) => {
  try {
    const record = JSON.parse(line);
    const references = [
      record["request.id"],
      record.request_id,
      record["client.origin_request_id"],
      record["client.request_id"],
      record["client.reference"],
    ];
    const matches = references.some(
      (reference) =>
        reference === requestId ||
        (requestId.length === 8 &&
          typeof reference === "string" &&
          reference.startsWith(requestId)),
    );
    if (matches) process.stdout.write(`${line}\n`);
  } catch {
    if (line.includes(requestId)) process.stdout.write(`${line}\n`);
  }
});
child.on("error", (error) => {
  console.error(`Could not follow application logs: ${error.message}`);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
