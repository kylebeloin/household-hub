import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import type { IHealth } from "../../models";
import { HealthService } from "../health";
import { OfflineStatusService } from ".";

const healthy: IHealth = { status: "ok", database: "ok" };

describe("OfflineStatusService.watchConnectivity", () => {
  let stop: () => void;

  beforeEach(() => {
    jest.useFakeTimers();
    OfflineStatusService.markOnline();
    stop = OfflineStatusService.watchConnectivity();
  });

  afterEach(() => {
    stop();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("stays offline after the online event until the API answers", async () => {
    const getHealth = jest
      .spyOn(HealthService, "getHealth")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(healthy);
    window.dispatchEvent(new Event("offline"));
    expect(OfflineStatusService.getSnapshot().isOffline).toBe(true);

    window.dispatchEvent(new Event("online"));
    await jest.advanceTimersByTimeAsync(0);
    expect(getHealth).toHaveBeenCalledTimes(1);
    expect(OfflineStatusService.getSnapshot().isOffline).toBe(true);

    await jest.advanceTimersByTimeAsync(30_000);
    expect(getHealth).toHaveBeenCalledTimes(2);
    expect(OfflineStatusService.getSnapshot().isOffline).toBe(false);
  });

  it("does not probe the API while already online", async () => {
    const getHealth = jest.spyOn(HealthService, "getHealth");
    window.dispatchEvent(new Event("online"));
    await jest.advanceTimersByTimeAsync(30_000);
    expect(getHealth).not.toHaveBeenCalled();
  });
});
