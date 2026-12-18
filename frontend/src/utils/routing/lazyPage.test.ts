import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { createElement, Fragment, Suspense, type ComponentType } from "react";
import { lazyPage, preloadPages } from "./lazyPage";

const page = (text: string) => () => createElement("p", null, text);

describe("lazyPage", () => {
  it("preloads each page once and retries a failed one when it renders", async () => {
    const loadFirst = jest
      .fn<() => Promise<ComponentType>>()
      .mockResolvedValue(page("loaded"));
    const loadSecond = jest
      .fn<() => Promise<ComponentType>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(page("retried"));
    const First = lazyPage(loadFirst);
    const Second = lazyPage(loadSecond);

    await preloadPages();
    await preloadPages();
    expect(loadFirst).toHaveBeenCalledTimes(1);
    expect(loadSecond).toHaveBeenCalledTimes(1);

    render(
      createElement(
        Suspense,
        { fallback: null },
        createElement(
          Fragment,
          null,
          createElement(First),
          createElement(Second),
        ),
      ),
    );

    expect(await screen.findByText("loaded")).toBeTruthy();
    expect(await screen.findByText("retried")).toBeTruthy();
    expect(loadFirst).toHaveBeenCalledTimes(1);
    expect(loadSecond).toHaveBeenCalledTimes(2);
  });
});
