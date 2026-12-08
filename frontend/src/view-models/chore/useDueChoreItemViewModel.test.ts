import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { StaleContextError } from "../../services/errors";
import type { IOccurrenceCommands } from "./IOccurrenceCommands";
import { useDueChoreItemViewModel } from "./useDueChoreItemViewModel";

function commandsOf(fields: Partial<IOccurrenceCommands> = {}) {
  return {
    isRefreshing: false,
    complete: jest.fn<IOccurrenceCommands["complete"]>(async () => {}),
    skip: jest.fn<IOccurrenceCommands["skip"]>(async () => {}),
    reopen: jest.fn<IOccurrenceCommands["reopen"]>(async () => {}),
    ...fields,
  };
}

describe("useDueChoreItemViewModel", () => {
  it("completes and skips this occurrence", async () => {
    const commands = commandsOf();
    const { result } = renderHook(() =>
      useDueChoreItemViewModel("occ-1", commands),
    );

    await act(async () => {
      await expect(result.current.complete()).resolves.toBeNull();
      await expect(result.current.skip()).resolves.toBeNull();
    });

    expect(commands.complete).toHaveBeenCalledWith("occ-1");
    expect(commands.skip).toHaveBeenCalledWith("occ-1");
  });

  it("is disabled while a command runs or the store refreshes", async () => {
    let finish!: () => void;
    const commands = commandsOf({
      complete: () => new Promise<void>((resolve) => (finish = resolve)),
    });
    const { result, rerender } = renderHook(
      (props: IOccurrenceCommands) => useDueChoreItemViewModel("occ-1", props),
      { initialProps: commands },
    );
    expect(result.current.disabled).toBe(false);

    let completed!: Promise<string | null>;
    act(() => {
      completed = result.current.complete();
    });
    expect(result.current.disabled).toBe(true);
    await act(async () => {
      finish();
      await completed;
    });
    expect(result.current.disabled).toBe(false);

    rerender({ ...commands, isRefreshing: true });
    expect(result.current.disabled).toBe(true);
  });

  it("resolves a failure to a message", async () => {
    const commands = commandsOf({
      skip: () => Promise.reject(new Error("500")),
    });
    const { result } = renderHook(() =>
      useDueChoreItemViewModel("occ-1", commands),
    );

    await act(async () => {
      await expect(result.current.skip()).resolves.toBe(
        "We couldn't update this chore. Please try again.",
      );
    });
  });

  it("explains a stale household and still runs later commands", async () => {
    const complete = jest
      .fn<IOccurrenceCommands["complete"]>(async () => {})
      .mockRejectedValueOnce(new StaleContextError("changed"));
    const commands = commandsOf({ complete });
    const { result } = renderHook(() =>
      useDueChoreItemViewModel("occ-1", commands),
    );

    await act(async () => {
      await expect(result.current.complete()).resolves.toBe(
        "Your household changed, so this change was not saved.",
      );
    });
    await act(async () => {
      await expect(result.current.complete()).resolves.toBeNull();
    });
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("undoes by reopening, even while another command is pending", async () => {
    const commands = commandsOf({ complete: () => new Promise(() => {}) });
    const { result } = renderHook(() =>
      useDueChoreItemViewModel("occ-1", commands),
    );

    act(() => {
      void result.current.complete();
    });
    await act(async () => {
      await expect(result.current.undo()).resolves.toBeNull();
    });
    expect(commands.reopen).toHaveBeenCalledWith("occ-1");
  });

  it("resolves a failed undo to a message", async () => {
    const commands = commandsOf({
      reopen: () => Promise.reject(new StaleContextError("changed")),
    });
    const { result } = renderHook(() =>
      useDueChoreItemViewModel("occ-1", commands),
    );

    await act(async () => {
      await expect(result.current.undo()).resolves.toBe(
        "We couldn't undo that. Please try again.",
      );
    });
  });
});
