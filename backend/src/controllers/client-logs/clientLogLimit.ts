import type { RequestHandler } from "express";
import { HttpTooManyRequests } from "../../http";

const maxRequests = 30;
const windowMs = 60_000;
const maxClients = 10_000;

interface IWindow {
  count: number;
  resetAt: number;
}

/** Bounds unauthenticated client-log intake by source IP without logging it. */
export function clientLogLimit(now: () => number = Date.now): RequestHandler {
  const windows = new Map<string, IWindow>();
  return (request, _response, next) => {
    const time = now();
    if (windows.size > maxClients) {
      for (const [ip, window] of windows) {
        if (window.resetAt <= time) windows.delete(ip);
      }
    }
    const ip = request.ip ?? "unknown";
    if (!windows.has(ip) && windows.size >= maxClients) {
      const oldest = windows.keys().next().value;
      if (oldest) windows.delete(oldest);
    }
    const window = windows.get(ip);
    if (window && window.resetAt > time && window.count >= maxRequests) {
      next(new HttpTooManyRequests(Math.ceil((window.resetAt - time) / 1000)));
      return;
    }
    if (!window || window.resetAt <= time)
      windows.set(ip, { count: 1, resetAt: time + windowMs });
    else window.count += 1;
    next();
  };
}
