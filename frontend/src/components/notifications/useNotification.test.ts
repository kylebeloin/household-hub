import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { NotificationContext } from "./controller/NotificationContext";
import type { INotificationController } from "./controller/useNotificationController";
import { NotificationType } from "./NotificationType";
import { useNotification } from "./useNotification";

describe("useNotification", () => {
  it("returns the provider's queue function", () => {
    const queueNotification = jest.fn<
      INotificationController["queueNotification"]
    >(() => "id-1");
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        NotificationContext.Provider,
        {
          value: {
            notificationQueue: [],
            queueNotification,
            deleteNotification: jest.fn(),
          },
        },
        children,
      );

    const { result } = renderHook(() => useNotification(), { wrapper });

    expect(result.current).toBe(queueNotification);
  });

  it("throws when queuing outside a provider", () => {
    const { result } = renderHook(() => useNotification());

    expect(() =>
      result.current({ type: NotificationType.Basic, content: { body: "x" } }),
    ).toThrow("queueNotification called outside NotificationProvider.");
  });
});
