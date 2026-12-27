import type { RequestHandler } from "express";
import { HttpTooManyRequests } from "../http";
import { LogScope, recordSecurityEvent, SecurityEvent } from "../logging";

const defaultMaxFailures = 10;
const defaultWindowMs = 15 * 60 * 1000;
const sweepThreshold = 10_000;

interface IFailureWindow {
  count: number;
  resetAt: number;
}

/** Blocks a client IP after repeated 401 responses until its window expires; a success clears it. */
export function failedLoginLimit(
  maxFailures = defaultMaxFailures,
  windowMs = defaultWindowMs,
): RequestHandler {
  const failures = new Map<string, IFailureWindow>();

  return (request, response, next) => {
    const now = Date.now();
    const key = request.ip ?? "unknown";
    if (failures.size > sweepThreshold) {
      for (const [ip, entry] of failures) {
        if (entry.resetAt <= now) failures.delete(ip);
      }
    }
    const entry = failures.get(key);
    if (entry && entry.resetAt > now && entry.count >= maxFailures) {
      recordSecurityEvent(SecurityEvent.loginLock, { "client.address": key });
      next(new HttpTooManyRequests(Math.ceil((entry.resetAt - now) / 1000)));
      return;
    }
    // "finish" runs outside the request's async context.
    const scope = LogScope.current;
    response.on("finish", () => {
      if (response.statusCode < 400) {
        failures.delete(key);
        return;
      }
      if (response.statusCode !== 401) return;
      const existing = failures.get(key);
      const finishedAt = Date.now();
      if (existing && existing.resetAt > finishedAt) existing.count += 1;
      else failures.set(key, { count: 1, resetAt: finishedAt + windowMs });
      if (failures.get(key)?.count === maxFailures) {
        scope?.annotate({
          "event.category": "security",
          "security.event": SecurityEvent.loginFailMax,
          "client.address": key,
        });
      }
    });
    next();
  };
}
