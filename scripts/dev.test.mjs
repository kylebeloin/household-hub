import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./dev.mjs", import.meta.url));

test("rejects invalid arguments", () => {
  const result = spawnSync(process.execPath, [script, "--invalid"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage:/);
});

test("reports an unavailable Docker daemon before starting Compose", () => {
  const result = spawnSync(process.execPath, [script], {
    encoding: "utf8",
    env: { ...process.env, PATH: "" },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Docker is unavailable/);
});
