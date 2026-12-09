import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./dev.mjs", import.meta.url));
const composeScript = fileURLToPath(new URL("./compose.mjs", import.meta.url));

/** Puts fake engines on PATH: `info` exits with the given status, and every other call is logged and fails. */
function withEngines(engines, run, argv = [script]) {
  const bin = mkdtempSync(join(tmpdir(), "dev-test-"));
  const log = join(bin, "calls.log");
  for (const [name, infoStatus] of Object.entries(engines)) {
    const path = join(bin, name);
    writeFileSync(
      path,
      `#!/bin/sh\n[ "$1" = info ] && exit ${infoStatus}\necho "${name} $*" >> "${log}"\nexit 3\n`,
    );
    chmodSync(path, 0o755);
  }
  try {
    const result = spawnSync(process.execPath, argv, {
      encoding: "utf8",
      env: { ...process.env, PATH: bin },
    });
    run(result, readFileSync(log, "utf8").trim());
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
}

test("rejects invalid arguments", () => {
  const result = spawnSync(process.execPath, [script, "--invalid"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage:/);
});

test("reports a missing container engine before starting Compose", () => {
  const result = spawnSync(process.execPath, [script], {
    encoding: "utf8",
    env: { ...process.env, PATH: "" },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No container engine is available/);
});

test("prefers Docker when both engines are running", () => {
  withEngines({ docker: 0, podman: 0 }, (result, calls) => {
    assert.equal(result.status, 3);
    assert.equal(calls, "docker compose up -d --wait --force-recreate");
    assert.match(result.stderr, /npm run dev:logs/);
  });
});

test("falls back to Podman when Docker is not running", () => {
  withEngines({ docker: 1, podman: 0 }, (result, calls) => {
    assert.equal(result.status, 3);
    assert.equal(calls, "podman compose up -d --wait --force-recreate");
    assert.match(result.stderr, /npm run dev:logs/);
  });
});

test("compose.mjs passes its arguments to the running engine", () => {
  withEngines(
    { docker: 1, podman: 0 },
    (result, calls) => {
      assert.equal(result.status, 3);
      assert.equal(calls, "podman compose exec api npm run seed -- --reset");
    },
    [composeScript, "exec", "api", "npm", "run", "seed", "--", "--reset"],
  );
});
