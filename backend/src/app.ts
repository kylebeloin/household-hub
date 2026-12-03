import { createServer, type Server } from "node:http";
import type { HealthService } from "./services/health-service";

export function createApp(healthService: HealthService): Server {
  return createServer(async (req, res) => {
    if (req.method !== "GET" || req.url !== "/api/health") {
      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }

    const health = await healthService.check();
    res.writeHead(health.status === "ok" ? 200 : 503, {
      "content-type": "application/json",
      "cache-control": "no-store",
    });
    res.end(JSON.stringify(health));
  });
}
