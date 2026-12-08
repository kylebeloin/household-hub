/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import { HealthService } from "./HealthService";

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

describe("HealthService.getHealth", () => {
  it("requests uncached health with the given signal", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(respond(200, { status: "ok", database: "ok" }));
    const { signal } = new AbortController();

    await expect(HealthService.getHealth(signal)).resolves.toEqual({
      status: "ok",
      database: "ok",
    });
    expect(fetchSpy).toHaveBeenCalledWith("/api/health", {
      signal,
      cache: "no-store",
    });
  });

  it("returns the body of a 503 when a dependency is down", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(respond(503, { status: "error", database: "error" }));

    await expect(HealthService.getHealth()).resolves.toEqual({
      status: "error",
      database: "error",
    });
  });

  it.each([500, 502, 404])("rejects a %i response", async (status) => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(respond(status, { status: "ok", database: "ok" }));

    await expect(HealthService.getHealth()).rejects.toThrow(
      "Health request failed",
    );
  });

  it("rejects a body that does not match the schema", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(respond(503, { status: "degraded", database: "ok" }));

    await expect(HealthService.getHealth()).rejects.toThrow(ZodError);
  });
});
