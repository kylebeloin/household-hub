import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { usePolling, useRefreshOnVisible } from "./usePolling";

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hidden,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("usePolling", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setHidden(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("calls refresh on every interval", () => {
    const refresh = jest.fn();
    renderHook(() => usePolling(refresh, 1000));

    jest.advanceTimersByTime(3000);

    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it("does nothing without an interval", () => {
    const refresh = jest.fn();
    renderHook(() => usePolling(refresh, undefined));

    jest.advanceTimersByTime(60_000);
    setHidden(false);

    expect(refresh).not.toHaveBeenCalled();
  });

  it("pauses while hidden and refreshes at once when visible again", () => {
    const refresh = jest.fn();
    renderHook(() => usePolling(refresh, 1000));

    setHidden(true);
    jest.advanceTimersByTime(5000);
    expect(refresh).not.toHaveBeenCalled();

    setHidden(false);
    expect(refresh).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("does not start while the page is hidden", () => {
    setHidden(true);
    const refresh = jest.fn();
    renderHook(() => usePolling(refresh, 1000));

    jest.advanceTimersByTime(5000);

    expect(refresh).not.toHaveBeenCalled();
  });

  it("calls the latest refresh without restarting the timer", () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = renderHook(
      ({ refresh }) => usePolling(refresh, 1000),
      { initialProps: { refresh: first } },
    );

    jest.advanceTimersByTime(500);
    rerender({ refresh: second });
    jest.advanceTimersByTime(500);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("stops on unmount", () => {
    const refresh = jest.fn();
    const { unmount } = renderHook(() => usePolling(refresh, 1000));

    unmount();
    jest.advanceTimersByTime(5000);
    setHidden(false);

    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("useRefreshOnVisible", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setHidden(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("refreshes after the tab has been hidden for the minimum duration", () => {
    const refresh = jest.fn();
    renderHook(() => useRefreshOnVisible(refresh, 1000));

    setHidden(true);
    jest.advanceTimersByTime(1000);
    setHidden(false);

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh after a brief tab switch", () => {
    const refresh = jest.fn();
    renderHook(() => useRefreshOnVisible(refresh, 1000));

    setHidden(true);
    jest.advanceTimersByTime(999);
    setHidden(false);

    expect(refresh).not.toHaveBeenCalled();
  });

  it("does not refresh when becoming visible without a hidden transition", () => {
    const refresh = jest.fn();
    renderHook(() => useRefreshOnVisible(refresh, 1000));

    setHidden(false);

    expect(refresh).not.toHaveBeenCalled();
  });
});
