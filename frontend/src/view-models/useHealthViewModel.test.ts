import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { IHealth } from "../models";
import { HealthService } from "../services/health";
import { useHealthViewModel } from "./useHealthViewModel";

const ok: IHealth = { status: "ok", database: "ok" };
const down: IHealth = { status: "ok", database: "error" };

// jsdom has no fetch, so the service is stubbed; its responses are tested beside it.
describe("useHealthViewModel", () => {
  it("exposes the health request as a promise", async () => {
    const getHealth = jest
      .spyOn(HealthService, "getHealth")
      .mockResolvedValue(ok);

    const { result } = renderHook(() => useHealthViewModel());

    await expect(result.current.healthPromise).resolves.toEqual(ok);
    expect(result.current.isRefreshing).toBe(false);
    expect(getHealth).toHaveBeenCalledWith(expect.any(AbortSignal));
  });

  it("refresh requests again and aborts the request it replaces", async () => {
    const getHealth = jest
      .spyOn(HealthService, "getHealth")
      .mockResolvedValueOnce(down)
      .mockResolvedValueOnce(ok);

    const { result } = renderHook(() => useHealthViewModel());
    const first = result.current.healthPromise;
    const firstSignal = getHealth.mock.calls[0][0];

    act(() => result.current.refresh());

    await waitFor(() => expect(result.current.healthPromise).not.toBe(first));
    await expect(result.current.healthPromise).resolves.toEqual(ok);
    expect(getHealth).toHaveBeenCalledTimes(2);
    expect(firstSignal?.aborted).toBe(true);
  });
});
