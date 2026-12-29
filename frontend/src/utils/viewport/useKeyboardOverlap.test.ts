import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { useKeyboardOverlap } from "./useKeyboardOverlap";

class FakeViewport extends EventTarget {
  height = 800;
  offsetTop = 0;

  change(height: number, offsetTop = 0) {
    this.height = height;
    this.offsetTop = offsetTop;
    act(() => {
      this.dispatchEvent(new Event("resize"));
    });
  }
}

describe("useKeyboardOverlap", () => {
  let viewport: FakeViewport;
  let element: HTMLElement;
  let main: HTMLElement;
  const originalObserver = window.ResizeObserver;
  const originalViewport = Object.getOwnPropertyDescriptor(
    window,
    "visualViewport",
  );
  let resize: () => void;

  beforeEach(() => {
    viewport = new FakeViewport();
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: viewport,
    });
    window.ResizeObserver = class {
      constructor(callback: ResizeObserverCallback) {
        resize = () => callback([], this);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    main = document.createElement("main");
    main.getBoundingClientRect = () => new DOMRect(0, 0, 390, 740);
    element = document.createElement("div");
    main.append(element);
  });

  afterEach(() => {
    window.ResizeObserver = originalObserver;
    if (originalViewport)
      Object.defineProperty(window, "visualViewport", originalViewport);
    else Reflect.deleteProperty(window, "visualViewport");
  });

  function render() {
    const ref = { current: element };
    const hook = renderHook(() => useKeyboardOverlap(ref));
    return () => hook.result.current;
  }

  it("is zero while the element is fully visible", () => {
    const read = render();

    expect(read()).toBe(0);
  });

  it("tracks consecutive keyboard resizes even while the dock is still moving", () => {
    const read = render();

    viewport.change(600);
    expect(read()).toBe(140);
    element.getBoundingClientRect = () => new DOMRect(0, 610, 390, 70);
    viewport.change(500);
    expect(read()).toBe(240);
  });

  it("recalculates when the scrollport resizes without a viewport event", () => {
    const read = render();
    viewport.change(500);
    main.getBoundingClientRect = () => new DOMRect(0, 0, 390, 710);
    act(() => resize());
    expect(read()).toBe(210);
  });

  it("accounts for a scrolled visual viewport and drops back when it closes", () => {
    const read = render();

    viewport.change(500, 100);
    expect(read()).toBe(140);

    viewport.change(800);
    expect(read()).toBe(0);
  });
});
