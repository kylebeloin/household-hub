import { describe, expect, it } from "@jest/globals";
import type { IJobRecord } from "../../models";
import { describeJob } from "./jobDescriptions";

const base: IJobRecord = {
  id: "job-1",
  kind: "jobs.prune",
  status: "queued",
  attempts: 0,
  maxAttempts: 5,
  runAt: "2026-12-09T10:00:00.000Z",
  lockedBy: null,
  lockedAt: null,
  lastError: null,
  completedAt: null,
  failedAt: null,
  createdAt: "2026-12-09T09:00:00.000Z",
  updatedAt: "2026-12-09T09:00:00.000Z",
};

describe("describeJob", () => {
  it("describes a queued job and when it runs", () => {
    const description = describeJob(base);
    expect(description).toMatchObject({
      status: "Queued",
      attempts: "0 of 5 attempts",
      error: null,
      canRetry: false,
    });
    expect(description.when).toMatch(/^Runs \S/);
  });

  it("calls a queued job with an error retrying", () => {
    expect(
      describeJob({ ...base, attempts: 2, lastError: "boom" }),
    ).toMatchObject({ status: "Retrying", error: "boom", canRetry: false });
  });

  it("names the worker running a job", () => {
    const description = describeJob({
      ...base,
      status: "running",
      lockedBy: "hub:42",
      lockedAt: "2026-12-09T10:00:00.000Z",
    });
    expect(description.status).toBe("Running");
    expect(description.when).toMatch(/^Started .+ on hub:42$/);
  });

  it("offers a retry only for a failed job", () => {
    expect(
      describeJob({
        ...base,
        status: "failed",
        attempts: 5,
        lastError: "boom",
        failedAt: "2026-12-09T10:05:00.000Z",
      }),
    ).toMatchObject({ status: "Failed", canRetry: true, error: "boom" });
    expect(
      describeJob({
        ...base,
        status: "completed",
        attempts: 1,
        completedAt: "2026-12-09T10:01:00.000Z",
      }),
    ).toMatchObject({ status: "Completed", canRetry: false });
  });
});
