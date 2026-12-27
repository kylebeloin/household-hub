import { describe, expect, it, jest } from "@jest/globals";
import type { IClientLogEntry } from "./IClientLogEntry";
import { LogService } from "./LogService";
import { routeTemplate } from "./routeTemplate";

describe("LogService", () => {
  it("redacts sensitive values, deduplicates and batches reports", async () => {
    const batches: IClientLogEntry[][] = [];
    const logger = new LogService(async (entries) => {
      batches.push([...entries]);
      return true;
    });
    jest.spyOn(console, "error").mockImplementation(() => {});

    logger.error("ui.failed", {
      "error.type": "TypeError",
      "error.message":
        "Contact alex@example.test at https://example.test/a?token=x password=supersecret Bearer abc",
      password: "do-not-send",
    });
    logger.error("ui.failed", {
      "error.type": "TypeError",
      "error.message":
        "Contact alex@example.test at https://example.test/a?token=x password=supersecret Bearer abc",
      password: "do-not-send",
    });
    await logger.flush();

    expect(batches).toHaveLength(1);
    expect(batches[0][0].count).toBe(2);
    expect(JSON.stringify(batches)).not.toContain("alex@example.test");
    expect(JSON.stringify(batches)).not.toContain("do-not-send");
    expect(JSON.stringify(batches)).not.toContain("supersecret");
    expect(JSON.stringify(batches)).not.toContain("Bearer abc");
    expect(JSON.stringify(batches)).toContain("[redacted]");
  });

  it("holds reports offline and limits unique events to 30 per minute", async () => {
    const batches: IClientLogEntry[][] = [];
    const logger = new LogService(async (entries) => {
      batches.push([...entries]);
      return true;
    });
    jest.spyOn(console, "warn").mockImplementation(() => {});
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });
    for (let index = 0; index < 31; index++)
      logger.warn(`event.${index}`, { index });

    await logger.flush();
    expect(batches).toHaveLength(0);

    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    });
    await logger.flush();
    await logger.flush();
    expect(batches.flat()).toHaveLength(30);
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  it("normalizes routes without exposing query strings or record IDs", () => {
    expect(routeTemplate("/household/123/todos?search=secret")).toBe(
      "/household/:id/todos",
    );
    expect(
      routeTemplate("/calendar/00000000-0000-4000-8000-000000000001"),
    ).toBe("/calendar/:id");
  });
});
