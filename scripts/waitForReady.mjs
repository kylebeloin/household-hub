import { setTimeout as delay } from "node:timers/promises";

export const devUrl = "http://localhost:5173";

/** Whether the frontend, its API proxy and the database all answer. */
export async function isReady() {
  try {
    const response = await fetch("http://127.0.0.1:5173/api/health", {
      signal: AbortSignal.timeout(2000),
    });
    return response.ok && (await response.json()).database === "ok";
  } catch {
    // The frontend or its API proxy may still be starting.
    return false;
  }
}

/** Polls until the dev stack is ready; resolves to whether it became ready in time. */
export async function waitForReady(timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isReady()) return true;
    await delay(1000);
  }
  return false;
}
