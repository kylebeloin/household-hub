import { describe, expect, it } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { StaleContextError } from "../../services/errors";
import { useGroceryCommand } from "./useGroceryCommand";

const failure = "We couldn't change this list. Please try again.";

describe("useGroceryCommand", () => {
  it("resolves to null when the work succeeds", async () => {
    const { result } = renderHook(() => useGroceryCommand(failure));

    await act(async () => {
      await expect(result.current.act(async () => {})).resolves.toBeNull();
    });
  });

  it("resolves to the caller's message when the work fails", async () => {
    const { result } = renderHook(() => useGroceryCommand(failure));

    await act(async () => {
      await expect(
        result.current.act(() => Promise.reject(new Error("500"))),
      ).resolves.toBe(failure);
    });
  });

  it("explains a stale household and accepts the next command", async () => {
    const { result } = renderHook(() => useGroceryCommand(failure));

    await act(async () => {
      await expect(
        result.current.act(() =>
          Promise.reject(new StaleContextError("changed")),
        ),
      ).resolves.toBe("Your household changed, so this change was not saved.");
    });

    let ran = false;
    await act(async () => {
      await result.current.act(async () => {
        ran = true;
      });
    });
    expect(ran).toBe(true);
  });

  it("is pending while work runs and drops a second command", async () => {
    const { result } = renderHook(() => useGroceryCommand(failure));
    let finish!: () => void;
    let second = false;

    let first!: Promise<string | null>;
    act(() => {
      first = result.current.act(
        () => new Promise<void>((resolve) => (finish = resolve)),
      );
    });
    expect(result.current.isPending).toBe(true);

    await act(async () => {
      await expect(
        result.current.act(async () => {
          second = true;
        }),
      ).resolves.toBeNull();
      finish();
      await first;
    });
    expect(second).toBe(false);
    expect(result.current.isPending).toBe(false);
  });
});
