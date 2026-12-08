import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { NotificationContext } from "./controller/NotificationContext";
import type { INotificationController } from "./controller/useNotificationController";
import { NotificationType } from "./NotificationType";
import { useNotifyError } from "./useNotifyError";

describe("useNotifyError", () => {
  it("queues a keyed error notification and returns its id", () => {
    const queueNotification = jest.fn<
      INotificationController["queueNotification"]
    >(() => "save-failed");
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
    const { result } = renderHook(() => useNotifyError(), { wrapper });

    expect(result.current("save-failed", "Could not save.")).toBe(
      "save-failed",
    );
    expect(queueNotification).toHaveBeenCalledWith({
      type: NotificationType.Basic,
      key: "save-failed",
      content: { body: "Could not save." },
      options: { isError: true },
    });
  });
});
