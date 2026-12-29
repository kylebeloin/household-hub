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
  let shift: number;
  const layoutBottom = 740;

  beforeEach(() => {
    viewport = new FakeViewport();
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: viewport,
    });
    shift = 0;
    element = document.createElement("div");
    // The element moves up by whatever the hook last returned.
    element.getBoundingClientRect = () =>
      ({ bottom: layoutBottom - shift }) as DOMRect;
  });

  afterEach(() => {
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: undefined,
    });
  });

  function render() {
    const ref = { current: element };
    const hook = renderHook(() => useKeyboardOverlap(ref));
    return () => {
      shift = hook.result.current;
      return shift;
    };
  }

  it("is zero while the element is fully visible", () => {
    const read = render();

    expect(read()).toBe(0);
  });

  it("lifts the element above a keyboard and settles once moved", () => {
    const read = render();

    viewport.change(500);
    expect(read()).toBe(240);

    viewport.change(500);
    expect(read()).toBe(240);
  });

  it("accounts for a scrolled visual viewport and drops back when it closes", () => {
    const read = render();

    viewport.change(500, 100);
    expect(read()).toBe(140);

    viewport.change(800);
    expect(read()).toBe(0);
  });
});
