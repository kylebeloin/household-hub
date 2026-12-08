import { describe, expect, it } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { useGrocerySearchViewModel } from "./useGrocerySearchViewModel";

function render(url: string) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(MemoryRouter, { initialEntries: [url] }, children);
  return renderHook(
    () => ({ vm: useGrocerySearchViewModel(), location: useLocation() }),
    { wrapper },
  );
}

describe("useGrocerySearchViewModel", () => {
  it("reads the trimmed query from the URL", () => {
    const { result } = render("/groceries?q=%20milk%20");

    expect(result.current.vm.query).toBe("milk");
    expect(result.current.vm.isSearching).toBe(false);
  });

  it("is empty without a query", () => {
    const { result } = render("/groceries");

    expect(result.current.vm.query).toBe("");
  });

  it("writes a trimmed search to the URL", async () => {
    const { result } = render("/groceries");

    await act(async () => result.current.vm.search("  eggs "));

    expect(result.current.location.search).toBe("?q=eggs");
    expect(result.current.vm.query).toBe("eggs");
  });

  it("clears the query for a blank search", async () => {
    const { result } = render("/groceries?q=milk");

    await act(async () => result.current.vm.search("   "));

    expect(result.current.location.search).toBe("");
    expect(result.current.vm.query).toBe("");
  });
});
