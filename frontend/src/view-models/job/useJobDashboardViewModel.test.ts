import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type PropsWithChildren } from "react";
import { UserProvider } from "../../contexts/user";
import type { IJobRecord, IJobSummary } from "../../models";
import { SessionExpiredError } from "../../services/errors";
import { JobService } from "../../services/job";
import { UserService } from "../../services/user";
import { useJobDashboardViewModel } from "./useJobDashboardViewModel";

const summary: IJobSummary = { queued: 0, running: 0, completed: 0, failed: 1 };
const failed: IJobRecord = {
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

describe("useJobDashboardViewModel", () => {
  beforeEach(() => {
    jest.spyOn(UserService, "getCurrentUser").mockResolvedValue(null);
  });

  function renderDashboard() {
    return renderHook(() => useJobDashboardViewModel(), {
      wrapper: ({ children }: PropsWithChildren) =>
        createElement(UserProvider, null, children),
    });
  }

  it("rechecks the user after an unauthorized initial load", async () => {
    const error = new SessionExpiredError("Session expired");
    jest.spyOn(JobService, "summary").mockRejectedValue(error);
    jest.spyOn(JobService, "list").mockResolvedValue([]);
    const { result } = renderDashboard();

    await act(async () => {
      await expect(result.current.store.promise).rejects.toBe(error);
    });
    expect(UserService.getCurrentUser).toHaveBeenCalledTimes(2);
  });

  it("loads the summary and every job, then one status after a filter change", async () => {
    jest.spyOn(JobService, "summary").mockResolvedValue(summary);
    const list = jest.spyOn(JobService, "list").mockResolvedValue([failed]);

    const { result } = renderDashboard();

    await expect(result.current.store.promise).resolves.toEqual({
      summary,
      jobs: [failed],
    });
    expect(list).toHaveBeenLastCalledWith(undefined, expect.any(AbortSignal));

    act(() => result.current.changeFilter("failed"));

    await waitFor(() => expect(result.current.filter).toBe("failed"));
    await result.current.store.promise;
    expect(list).toHaveBeenLastCalledWith("failed", expect.any(AbortSignal));
  });

  it("retries a job and reloads, or returns a message when it fails", async () => {
    jest.spyOn(JobService, "summary").mockResolvedValue(summary);
    const list = jest.spyOn(JobService, "list").mockResolvedValue([failed]);
    const retry = jest
      .spyOn(JobService, "retry")
      .mockResolvedValueOnce({ ...failed, status: "queued", attempts: 0 })
      .mockRejectedValueOnce(new Error("nope"));

    const { result } = renderDashboard();
    await result.current.store.promise;
    const loads = list.mock.calls.length;

    let message: string | null = "";
    await act(async () => {
      message = await result.current.retry("job-1");
    });
    expect(message).toBeNull();
    expect(retry).toHaveBeenCalledWith("job-1");
    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(loads));

    await act(async () => {
      message = await result.current.retry("job-1");
    });
    expect(message).toBe("We couldn't retry this job. Please try again.");
  });

  it("rechecks the user after an unauthorized refresh despite cached dashboard data", async () => {
    const load = jest.spyOn(JobService, "summary").mockResolvedValue(summary);
    jest.spyOn(JobService, "list").mockResolvedValue([failed]);
    const { result } = renderDashboard();
    await result.current.store.promise;
    load.mockRejectedValue(new SessionExpiredError("Session expired"));

    await act(async () => {
      result.current.store.refresh();
    });

    await waitFor(() =>
      expect(UserService.getCurrentUser).toHaveBeenCalledTimes(2),
    );
    await expect(result.current.store.promise).resolves.toEqual({
      summary,
      jobs: [failed],
    });
  });

  it("rechecks the user when retrying a job finds an expired session", async () => {
    jest.spyOn(JobService, "summary").mockResolvedValue(summary);
    jest.spyOn(JobService, "list").mockResolvedValue([failed]);
    jest
      .spyOn(JobService, "retry")
      .mockRejectedValue(new SessionExpiredError("Session expired"));
    const { result } = renderDashboard();
    await result.current.store.promise;

    await act(async () => {
      expect(await result.current.retry("job-1")).toBe(
        "We couldn't retry this job. Please try again.",
      );
    });

    expect(UserService.getCurrentUser).toHaveBeenCalledTimes(2);
  });
});
