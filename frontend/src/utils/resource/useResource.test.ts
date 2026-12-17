import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { useResource } from "./useResource";

describe("useResource", () => {
  it("starts a remount from the last loaded result, then reloads it", async () => {
    const load = jest
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockResolvedValueOnce("first")
      .mockResolvedValueOnce("second");
    const first = renderHook(() => useResource(load));
    const loaded = first.result.current.promise;
    await expect(loaded).resolves.toBe("first");
    first.unmount();

    const rendered: Promise<string>[] = [];
    const { result } = renderHook(() => {
      const resource = useResource(load);
      rendered.push(resource.promise);
      return resource;
    });

    expect(rendered[0]).toBe(loaded);
    await expect(result.current.promise).resolves.toBe("second");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps the loaded result and reports the error when a refresh fails", async () => {
    const error = new Error("offline");
    const load = jest
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockResolvedValueOnce("loaded")
      .mockRejectedValueOnce(error);
    const onRefreshError = jest.fn();
    const { result } = renderHook(() => useResource(load, { onRefreshError }));
    await expect(result.current.promise).resolves.toBe("loaded");

    act(() => result.current.refresh());

    await expect(result.current.promise).resolves.toBe("loaded");
    expect(onRefreshError).toHaveBeenCalledWith(error);
  });

  it("shares a failed load with a render that has not committed, instead of requesting again", async () => {
    const error = new Error("offline");
    const load = jest
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockRejectedValue(error);
    const first = renderHook(() => useResource(load));
    const failed = first.result.current.promise;
    await expect(failed).rejects.toBe(error);

    // React retries an uncommitted render from scratch, like a new consumer.
    const retry = renderHook(() => useResource(load));

    expect(retry.result.current.promise).toBe(failed);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("still rejects a failed first load and retries it", async () => {
    const load = jest
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("loaded");
    const { result } = renderHook(() => useResource(load));
    await expect(result.current.promise).rejects.toThrow("offline");

    act(() => result.current.refresh());

    await expect(result.current.promise).resolves.toBe("loaded");
  });
});
