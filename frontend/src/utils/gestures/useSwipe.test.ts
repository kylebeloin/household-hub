import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import type { MouseEvent, PointerEvent } from "react";
import { useSwipe } from "./useSwipe";

function pointer(clientX: number, clientY: number, pointerType = "touch") {
  return { clientX, clientY, pointerType, pointerId: 1 } as PointerEvent;
}

function setup() {
  const onSwipeLeft = jest.fn();
  const onSwipeRight = jest.fn();
  const { result } = renderHook(() => useSwipe({ onSwipeLeft, onSwipeRight }));
  const swipe = (
    from: [number, number],
    to: [number, number],
    type?: string,
  ) => {
    result.current.onPointerDown(pointer(...from, type));
    result.current.onPointerUp(pointer(...to, type));
  };
  return { result, swipe, onSwipeLeft, onSwipeRight };
}

describe("useSwipe", () => {
  it("calls the handler for a sideways swipe's direction", () => {
    const { swipe, onSwipeLeft, onSwipeRight } = setup();
    swipe([300, 200], [150, 210]);
    expect(onSwipeLeft).toHaveBeenCalledTimes(1);
    swipe([150, 200], [300, 190]);
    expect(onSwipeRight).toHaveBeenCalledTimes(1);
  });

  it("ignores short, mostly vertical, mouse and edge drags", () => {
    const { swipe, onSwipeLeft, onSwipeRight } = setup();
    swipe([300, 200], [260, 200]);
    swipe([300, 100], [200, 300]);
    swipe([300, 200], [100, 200], "mouse");
    swipe([10, 200], [200, 200]);
    expect(onSwipeLeft).not.toHaveBeenCalled();
    expect(onSwipeRight).not.toHaveBeenCalled();
  });

  it("follows a sideways drag and releases one too short to swipe", () => {
    const onDrag = jest.fn();
    const onRelease = jest.fn();
    const onSwipeLeft = jest.fn();
    const { result } = renderHook(() =>
      useSwipe({ onSwipeLeft, onSwipeRight: jest.fn(), onDrag, onRelease }),
    );
    result.current.onPointerDown(pointer(300, 200));
    result.current.onPointerMove(pointer(295, 200));
    result.current.onPointerMove(pointer(260, 205));
    result.current.onPointerUp(pointer(260, 205));
    expect(onDrag.mock.calls).toEqual([[-40]]);
    expect(onRelease).toHaveBeenCalledTimes(1);
    expect(onSwipeLeft).not.toHaveBeenCalled();
  });

  it("doesn't follow a vertical drag or release it", () => {
    const onDrag = jest.fn();
    const onRelease = jest.fn();
    const { result } = renderHook(() =>
      useSwipe({
        onSwipeLeft: jest.fn(),
        onSwipeRight: jest.fn(),
        onDrag,
        onRelease,
      }),
    );
    result.current.onPointerDown(pointer(300, 200));
    result.current.onPointerMove(pointer(290, 260));
    result.current.onPointerCancel();
    expect(onDrag).not.toHaveBeenCalled();
    expect(onRelease).not.toHaveBeenCalled();
  });

  it("swallows only the click that ends a swipe", () => {
    const { result, swipe } = setup();
    const click = () => {
      const event = {
        preventDefault: jest.fn(),
        stopPropagation: jest.fn(),
      };
      result.current.onClickCapture(event as unknown as MouseEvent);
      return event.stopPropagation;
    };
    swipe([300, 200], [100, 200]);
    expect(click()).toHaveBeenCalled();
    expect(click()).not.toHaveBeenCalled();
  });
});
