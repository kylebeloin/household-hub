import type { IClientLogEntry } from "./IClientLogEntry";

export const clientLogEndpoint = "/api/client-logs";

export type ClientLogTransport = (
  entries: readonly IClientLogEntry[],
  options: { beacon: boolean },
) => Promise<boolean>;

/** Sends a batch and reports whether it arrived, retaining failures for retry. */
export const sendClientLogs: ClientLogTransport = async (
  entries,
  { beacon },
) => {
  const body = JSON.stringify({ entries });
  if (beacon && typeof navigator.sendBeacon === "function") {
    const queued = navigator.sendBeacon(
      clientLogEndpoint,
      new Blob([body], { type: "application/json" }),
    );
    if (queued) return true;
  }
  return fetch(clientLogEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    credentials: "same-origin",
    keepalive: true,
  }).then(
    (response) => response.ok,
    () => false,
  );
};
