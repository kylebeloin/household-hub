/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import { SessionExpiredError } from "../errors";
import type { IJobRecord } from "../../models";
import { JobService } from "./JobService";

const job: IJobRecord = {
  id: "job-1",
  kind: "jobs.prune",
  status: "failed",
  attempts: 5,
  maxAttempts: 5,
  runAt: "2026-12-09T10:00:00.000Z",
  lockedBy: null,
  lockedAt: null,
  lastError: "boom",
  completedAt: null,
  failedAt: "2026-12-09T10:05:00.000Z",
  createdAt: "2026-12-09T09:00:00.000Z",
  updatedAt: "2026-12-09T10:05:00.000Z",
};

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

describe("JobService", () => {
  it.each([
    {
      call: () => JobService.summary(),
      path: "/api/jobs/summary",
      method: undefined,
      body: { queued: 1, running: 0, completed: 2, failed: 1 },
    },
    {
      call: () => JobService.list(),
      path: "/api/jobs",
      method: undefined,
      body: [job],
    },
    {
      call: () => JobService.list("failed"),
      path: "/api/jobs?status=failed",
      method: undefined,
      body: [job],
    },
    {
      call: () => JobService.retry("job 1"),
      path: "/api/jobs/job%201/retry",
      method: "POST",
      body: { ...job, status: "queued", attempts: 0, failedAt: null },
    },
  ])(
    "requests $path and returns the body",
    async ({ call, path, method, body }) => {
      const fetchSpy = jest
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(respond(200, body));

      await expect(call()).resolves.toEqual(body);
      expect(fetchSpy).toHaveBeenCalledWith(
        path,
        expect.objectContaining({
          ...(method && { method }),
          credentials: "same-origin",
          cache: "no-store",
        }),
      );
    },
  );

  it("reports an expired session", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(respond(401));
    await expect(JobService.summary()).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
  });

  it.each([403, 404, 409, 500])("rejects a %i response", async (status) => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(respond(status, {}));

    await expect(JobService.summary()).rejects.toThrow("Jobs request failed");
  });

  it("rejects a body that does not match the schema", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(respond(200, [{ ...job, status: "lost" }]));

    await expect(JobService.list()).rejects.toThrow(ZodError);
  });
});
