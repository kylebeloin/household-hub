import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createContext, createElement, type ReactNode } from "react";
import { useRequiredContext } from "./useRequiredContext";

const TestContext = createContext<string | null>(null);

describe("useRequiredContext", () => {
  it("returns the provided value", () => {
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestContext, { value: "ready" }, children);

    const { result } = renderHook(
      () => useRequiredContext(TestContext, "useThing", "ThingProvider"),
      { wrapper },
    );

    expect(result.current).toBe("ready");
  });

  it("throws an error naming the hook and provider outside a provider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(() =>
      renderHook(() =>
        useRequiredContext(TestContext, "useThing", "ThingProvider"),
      ),
    ).toThrow("useThing called outside ThingProvider");
  });
});
