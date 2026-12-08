import { describe, expect, it } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { StaleContextError } from "../services/errors";
import { useSubmission } from "./useSubmission";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useSubmission", () => {
  it("starts idle", () => {
    const { result } = renderHook(() => useSubmission<number>());

    expect(result.current.state).toEqual({ status: "idle" });
    expect(result.current.isPending).toBe(false);
    expect(result.current.isStale).toBe(false);
  });

  it("is pending while the action runs, then holds its data", async () => {
    const { result } = renderHook(() => useSubmission<number>());
    const work = deferred<number>();

    let submitted!: Promise<unknown>;
    act(() => {
      submitted = result.current.submit(() => work.promise);
    });
    expect(result.current.isPending).toBe(true);

    await act(async () => {
      work.resolve(7);
      await expect(submitted).resolves.toEqual([7, null]);
    });
    expect(result.current.state).toEqual({ status: "succeeded", data: 7 });
    expect(result.current.isPending).toBe(false);
  });

  it("resolves a failure instead of throwing", async () => {
    const { result } = renderHook(() => useSubmission<void>());
    const error = new Error("boom");

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(() => Promise.reject(error));
    });

    expect(outcome).toEqual([null, error]);
    expect(result.current.state).toEqual({ status: "failed", error });
  });

  it("wraps a synchronous throw from the action", async () => {
    const { result } = renderHook(() => useSubmission<void>());

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(() => {
        throw "nope";
      });
    });

    expect(outcome).toEqual([null, expect.any(Error)]);
    expect(result.current.state.status).toBe("failed");
  });

  it("records a validation message without running the action", async () => {
    const { result } = renderHook(() => useSubmission<void>());
    let ran = false;

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(
        async () => {
          ran = true;
        },
        () => "Enter a name.",
      );
    });

    expect(outcome).toBeNull();
    expect(ran).toBe(false);
    expect(result.current.state).toEqual({
      status: "invalid",
      message: "Enter a name.",
    });
  });

  it("runs the action when validation passes", async () => {
    const { result } = renderHook(() => useSubmission<string>());

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(
        async () => "ok",
        () => null,
      );
    });

    expect(outcome).toEqual(["ok", null]);
  });

  it("ignores a second submit in the same tick", async () => {
    const { result } = renderHook(() => useSubmission<number>());
    const work = deferred<number>();
    let calls = 0;
    const action = () => {
      calls++;
      return work.promise;
    };

    let first!: Promise<unknown>;
    let second!: Promise<unknown>;
    act(() => {
      first = result.current.submit(action);
      second = result.current.submit(action);
    });

    await expect(second).resolves.toBeNull();
    await act(async () => {
      work.resolve(1);
      await first;
    });
    expect(calls).toBe(1);
  });

  it("does not record a validation message while pending", async () => {
    const { result } = renderHook(() => useSubmission<number>());
    const work = deferred<number>();

    let first!: Promise<unknown>;
    act(() => {
      first = result.current.submit(() => work.promise);
    });
    await act(async () => {
      await result.current.submit(
        async () => 2,
        () => "invalid",
      );
    });
    expect(result.current.state).toEqual({ status: "pending" });

    await act(async () => {
      work.resolve(1);
      await first;
    });
    expect(result.current.state).toEqual({ status: "succeeded", data: 1 });
  });

  it("becomes stale on a StaleContextError and refuses further submits until reset", async () => {
    const { result } = renderHook(() => useSubmission<void>());
    const stale = new StaleContextError("changed");

    await act(async () => {
      await result.current.submit(() => Promise.reject(stale));
    });
    expect(result.current.state).toEqual({ status: "stale", error: stale });
    expect(result.current.isStale).toBe(true);

    let ran = false;
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.submit(async () => {
        ran = true;
      });
    });
    expect(outcome).toBeNull();
    expect(ran).toBe(false);

    act(() => result.current.reset());
    expect(result.current.state).toEqual({ status: "idle" });

    await act(async () => {
      outcome = await result.current.submit(async () => {
        ran = true;
      });
    });
    expect(ran).toBe(true);
    expect(result.current.state.status).toBe("succeeded");
  });

  it("allows a new submit after a failure", async () => {
    const { result } = renderHook(() => useSubmission<number>());

    await act(async () => {
      await result.current.submit(() => Promise.reject(new Error("x")));
    });
    await act(async () => {
      await result.current.submit(async () => 3);
    });

    expect(result.current.state).toEqual({ status: "succeeded", data: 3 });
  });
});
