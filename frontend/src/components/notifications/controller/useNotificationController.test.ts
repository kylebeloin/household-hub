import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { NotificationType } from "../NotificationType";
import type { INotification } from "../types";
import { useNotificationController } from "./useNotificationController";

const basic = (fields: Partial<INotification> = {}): INotification => ({
  type: NotificationType.Basic,
  content: { body: "Saved." },
  ...fields,
});

describe("useNotificationController", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("queues notifications oldest first under generated ids", () => {
    const { result } = renderHook(() => useNotificationController());

    let first = "";
    let second = "";
    act(() => {
      first = result.current.queueNotification(basic());
      second = result.current.queueNotification(basic());
    });

    expect(first).not.toBe(second);
    expect(result.current.notificationQueue.map((n) => n.id)).toEqual([
      first,
      second,
    ]);
    expect(result.current.notificationQueue[0]).toMatchObject(basic());
  });

  it("uses the key as the id", () => {
    const { result } = renderHook(() => useNotificationController());

    let id = "";
    act(() => {
      id = result.current.queueNotification(basic({ key: "saved" }));
    });

    expect(id).toBe("saved");
  });

  it("replaces a notification with the same key and moves it to the end", () => {
    const { result } = renderHook(() => useNotificationController());

    act(() => {
      result.current.queueNotification(basic({ key: "a" }));
      result.current.queueNotification(basic({ key: "b" }));
      result.current.queueNotification(
        basic({ key: "a", content: { body: "Saved again." } }),
      );
    });

    expect(
      result.current.notificationQueue.map((n) => [n.id, n.content]),
    ).toEqual([
      ["b", { body: "Saved." }],
      ["a", { body: "Saved again." }],
    ]);
  });

  it("dismisses after ten seconds by default", () => {
    const { result } = renderHook(() => useNotificationController());
    act(() => {
      result.current.queueNotification(basic());
    });

    act(() => jest.advanceTimersByTime(9_999));
    expect(result.current.notificationQueue).toHaveLength(1);

    act(() => jest.advanceTimersByTime(1));
    expect(result.current.notificationQueue).toHaveLength(0);
  });

  it("dismisses after the given duration", () => {
    const { result } = renderHook(() => useNotificationController());
    act(() => {
      result.current.queueNotification(basic({ options: { duration: 500 } }));
    });

    act(() => jest.advanceTimersByTime(500));

    expect(result.current.notificationQueue).toHaveLength(0);
  });

  it("restarts the timer when a keyed notification is queued again", () => {
    const { result } = renderHook(() => useNotificationController());
    act(() => {
      result.current.queueNotification(basic({ key: "a" }));
    });
    act(() => jest.advanceTimersByTime(8_000));
    act(() => {
      result.current.queueNotification(basic({ key: "a" }));
    });

    act(() => jest.advanceTimersByTime(8_000));
    expect(result.current.notificationQueue).toHaveLength(1);

    act(() => jest.advanceTimersByTime(2_000));
    expect(result.current.notificationQueue).toHaveLength(0);
  });

  it("closes a notification early and cancels its timer", () => {
    const { result } = renderHook(() => useNotificationController());
    act(() => {
      result.current.queueNotification(basic({ key: "a" }));
      result.current.queueNotification(basic({ key: "b" }));
    });

    act(() => result.current.notificationQueue[0].close());
    expect(result.current.notificationQueue.map((n) => n.id)).toEqual(["b"]);

    act(() => {
      result.current.queueNotification(basic({ key: "a" }));
    });
    act(() => jest.advanceTimersByTime(9_999));
    expect(result.current.notificationQueue.map((n) => n.id)).toEqual([
      "b",
      "a",
    ]);
  });

  it("deletes by id and ignores an unknown id", () => {
    const { result } = renderHook(() => useNotificationController());
    act(() => {
      result.current.queueNotification(basic({ key: "a" }));
    });

    act(() => result.current.deleteNotification("missing"));
    expect(result.current.notificationQueue).toHaveLength(1);

    act(() => result.current.deleteNotification("a"));
    expect(result.current.notificationQueue).toHaveLength(0);
  });

  it("keeps its callbacks stable across renders", () => {
    const { result } = renderHook(() => useNotificationController());
    const { queueNotification, deleteNotification } = result.current;

    act(() => {
      queueNotification(basic());
    });

    expect(result.current.queueNotification).toBe(queueNotification);
    expect(result.current.deleteNotification).toBe(deleteNotification);
  });
});
