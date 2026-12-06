import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";

/** Listens on a free local port, runs `work` with the base URL, then closes the server. */
export async function withServer(
  app: { listen(port: number, hostname: string): Server },
  work: (base: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    assert(address && typeof address !== "string");
    await work(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}
