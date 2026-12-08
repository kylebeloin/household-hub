import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { useFullscreen } from "./useFullscreen";

describe("useFullscreen", () => {
  let fullscreenElement: Element | null;
  let requestFullscreen: jest.Mock<() => Promise<void>>;
  let exitFullscreen: jest.Mock<() => Promise<void>>;

  const setFullscreen = (element: Element | null) => {
    fullscreenElement = element;
    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
  };

  beforeEach(() => {
    fullscreenElement = null;
    requestFullscreen = jest.fn(() => Promise.resolve());
    exitFullscreen = jest.fn(() => Promise.resolve());
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => fullscreenElement,
    });
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: exitFullscreen,
    });
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: requestFullscreen,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(document, "fullscreenElement");
    Reflect.deleteProperty(document, "fullscreenEnabled");
    Reflect.deleteProperty(document, "exitFullscreen");
    Reflect.deleteProperty(document.documentElement, "requestFullscreen");
  });

  it("reports availability and starts inactive", () => {
    const { result } = renderHook(() => useFullscreen());

    expect(result.current.available).toBe(true);
    expect(result.current.active).toBe(false);
  });

  it("tracks fullscreenchange events", () => {
    const { result } = renderHook(() => useFullscreen());

    setFullscreen(document.documentElement);
    expect(result.current.active).toBe(true);

    setFullscreen(null);
    expect(result.current.active).toBe(false);
  });

  it("enters and exits through the document", async () => {
    const { result } = renderHook(() => useFullscreen());

    await result.current.enter();
    await result.current.exit();

    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });

  it("swallows a refusal from the browser", async () => {
    requestFullscreen.mockRejectedValue(new TypeError("denied"));
    exitFullscreen.mockRejectedValue(new TypeError("not fullscreen"));
    const { result } = renderHook(() => useFullscreen());

    await expect(result.current.enter()).resolves.toBeUndefined();
    await expect(result.current.exit()).resolves.toBeUndefined();
  });

  it("leaves full screen on unmount only when active", () => {
    const first = renderHook(() => useFullscreen());
    first.unmount();
    expect(exitFullscreen).not.toHaveBeenCalled();

    const second = renderHook(() => useFullscreen());
    setFullscreen(document.documentElement);
    second.unmount();
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });
});
