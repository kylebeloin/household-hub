import { describe, expect, it } from "@jest/globals";
import { createElement } from "react";
import { NotificationType } from "../NotificationType";
import type { INotification } from "./INotification";
import { isBasicNotification, isCustomNotification } from "./guards";

const basic: INotification = {
  type: NotificationType.Basic,
  content: { body: "Saved." },
};

const custom: INotification = {
  type: NotificationType.Custom,
  content: createElement("strong", null, "Saved."),
};

describe("notification guards", () => {
  it("tells a basic notification from a custom one", () => {
    expect(isBasicNotification(basic)).toBe(true);
    expect(isCustomNotification(basic)).toBe(false);
    expect(isBasicNotification(custom)).toBe(false);
    expect(isCustomNotification(custom)).toBe(true);
  });
});
