import { spawnSync } from "node:child_process";

/**
 * Returns the first running container engine, `docker` or `podman`, or
 * `undefined` when neither is running. Docker comes first, so machines with
 * both keep their existing behaviour.
 */
export function findContainerEngine() {
  return ["docker", "podman"].find(
    (command) => spawnSync(command, ["info"], { stdio: "ignore" }).status === 0,
  );
}

export const noEngineMessage =
  "No container engine is available. Install and start Docker or Podman (podman machine start), then try again.";
