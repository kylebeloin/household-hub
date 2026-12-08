import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { useMediaQuery } from "./useMediaQuery";

interface IFakeMediaQueryList {
  matches: boolean;
  listeners: Set<() => void>;
}

describe("useMediaQuery", () => {
  let lists: Map<string, IFakeMediaQueryList>;

  const listFor = (query: string) => {
    let list = lists.get(query);
    if (!list) {
      list = { matches: false, listeners: new Set() };
      lists.set(query, list);
    }
    return list;
  };

  const change = (query: string, matches: boolean) => {
    const list = listFor(query);
    list.matches = matches;
    act(() => list.listeners.forEach((listener) => listener()));
  };

  beforeEach(() => {
    lists = new Map();
    window.matchMedia = jest.fn((query: string) => {
      const list = listFor(query);
      return {
        get matches() {
          return list.matches;
        },
        addEventListener: (_type: string, listener: () => void) =>
          list.listeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) =>
          list.listeners.delete(listener),
      } as unknown as MediaQueryList;
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("returns whether the query matches now", () => {
    listFor("(max-width: 40rem)").matches = true;

    const { result } = renderHook(() => useMediaQuery("(max-width: 40rem)"));

    expect(result.current).toBe(true);
  });

  it("re-renders when the match changes", () => {
    const { result } = renderHook(() => useMediaQuery("(hover: hover)"));
    expect(result.current).toBe(false);

    change("(hover: hover)", true);
    expect(result.current).toBe(true);

    change("(hover: hover)", false);
    expect(result.current).toBe(false);
  });

  it("follows a new query and stops listening to the old one", () => {
    listFor("(a)").matches = true;
    const { result, rerender } = renderHook(
      ({ query }) => useMediaQuery(query),
      { initialProps: { query: "(a)" } },
    );
    expect(result.current).toBe(true);

    rerender({ query: "(b)" });

    expect(result.current).toBe(false);
    expect(listFor("(a)").listeners.size).toBe(0);
    expect(listFor("(b)").listeners.size).toBe(1);
  });

  it("removes its listener on unmount", () => {
    const { unmount } = renderHook(() => useMediaQuery("(a)"));
    expect(listFor("(a)").listeners.size).toBe(1);

    unmount();

    expect(listFor("(a)").listeners.size).toBe(0);
  });
});
