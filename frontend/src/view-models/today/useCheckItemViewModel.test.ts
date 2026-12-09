import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { StaleContextError } from "../../services/errors";
import type { ICheckItem } from "./ICheckItem";
import { useCheckItemViewModel } from "./useCheckItemViewModel";

function itemOf(fields: Partial<ICheckItem> = {}) {
  return {
    key: "todo-1",
    title: "Call the plumber",
    check: jest.fn(async () => {}),
    uncheck: jest.fn(async () => {}),
    ...fields,
  };
}

describe("useCheckItemViewModel", () => {
  it("follows refreshed completion state and lets checked rows reopen", async () => {
    const item = itemOf({ isChecked: false });
    const { result, rerender } = renderHook(
      ({ isChecked }) => useCheckItemViewModel({ ...item, isChecked }),
      { initialProps: { isChecked: false } },
    );

    await act(async () => {
      await expect(result.current.check()).resolves.toBeNull();
    });
    expect(item.check).toHaveBeenCalledTimes(1);

    rerender({ isChecked: true });
    expect(result.current.isChecked).toBe(true);
    expect(result.current.disabled).toBe(false);
    await act(async () => {
      await expect(result.current.check()).resolves.toBeNull();
    });
    expect(item.uncheck).toHaveBeenCalledTimes(1);
    rerender({ isChecked: false });
    expect(result.current.isChecked).toBe(false);
  });

  it("keeps a completed row checked and usable when reopening fails", async () => {
    const { result } = renderHook(() =>
      useCheckItemViewModel(
        itemOf({
          isChecked: true,
          uncheck: () => Promise.reject(new Error("500")),
        }),
      ),
    );
    await act(async () => {
      await expect(result.current.check()).resolves.toBe(
        "We couldn't save that. Please try again.",
      );
    });
    expect(result.current.isChecked).toBe(true);
    expect(result.current.disabled).toBe(false);
  });

  it("disables persistent rows during a write or refresh", async () => {
    let finish!: () => void;
    const item = itemOf({
      isChecked: false,
      check: () => new Promise<void>((resolve) => (finish = resolve)),
    });
    const { result, rerender } = renderHook(
      ({ isRefreshing }) => useCheckItemViewModel({ ...item, isRefreshing }),
      { initialProps: { isRefreshing: false } },
    );
    let pending!: Promise<string | null>;
    act(() => {
      pending = result.current.check();
    });
    expect(result.current.disabled).toBe(true);
    await act(async () => {
      finish();
      await pending;
    });
    rerender({ isRefreshing: true });
    expect(result.current.disabled).toBe(true);
  });

  it("stays checked and disabled from the tap onwards", async () => {
    let finish!: () => void;
    const item = itemOf({
      check: () => new Promise<void>((resolve) => (finish = resolve)),
    });
    const { result } = renderHook(() => useCheckItemViewModel(item));
    expect(result.current.isChecked).toBe(false);

    let checked!: Promise<string | null>;
    act(() => {
      checked = result.current.check();
    });
    expect(result.current.isChecked).toBe(true);
    expect(result.current.disabled).toBe(true);

    await act(async () => {
      finish();
      await expect(checked).resolves.toBeNull();
    });
    expect(result.current.isChecked).toBe(true);
  });

  it("unticks and explains a failure", async () => {
    const { result } = renderHook(() =>
      useCheckItemViewModel(
        itemOf({ check: () => Promise.reject(new Error("500")) }),
      ),
    );

    await act(async () => {
      await expect(result.current.check()).resolves.toBe(
        "We couldn't save that. Please try again.",
      );
    });
    expect(result.current.isChecked).toBe(false);
    expect(result.current.disabled).toBe(false);
  });

  it("explains a stale household and can be checked again", async () => {
    const check = jest
      .fn(async () => {})
      .mockRejectedValueOnce(new StaleContextError("changed"));
    const { result } = renderHook(() =>
      useCheckItemViewModel(itemOf({ check })),
    );

    await act(async () => {
      await expect(result.current.check()).resolves.toBe(
        "Your household changed, so this change was not saved.",
      );
    });
    expect(result.current.isChecked).toBe(false);

    await act(async () => {
      await expect(result.current.check()).resolves.toBeNull();
    });
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("undoes, and explains a failed undo", async () => {
    const uncheck = jest
      .fn(async () => {})
      .mockRejectedValueOnce(new Error("500"));
    const { result } = renderHook(() =>
      useCheckItemViewModel(itemOf({ uncheck })),
    );

    await expect(result.current.undo()).resolves.toBe(
      "We couldn't undo that. Please try again.",
    );
    await expect(result.current.undo()).resolves.toBeNull();
  });
});
