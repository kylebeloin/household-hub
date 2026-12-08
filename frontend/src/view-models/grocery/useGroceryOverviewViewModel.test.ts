import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import type { GroceryOverviewStore } from "../../contexts/grocery";
import {
  GroceryOverviewContext,
  GroceryOverviewStoreContext,
} from "../../contexts/grocery/GroceryOverviewContext";
import type { IGroceryList } from "../../models";
import { StaleContextError } from "../../services/errors";
import type { IGroceryOverview } from "../../services/grocery";
import { useGroceryOverviewViewModel } from "./useGroceryOverviewViewModel";

const past: IGroceryList = {
  id: "old",
  name: "Last week",
  tag: "weekly",
  createdBy: "alex",
  completedAt: "2026-12-01T00:00:00Z",
  completedBy: "alex",
  createdAt: "2026-11-30T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  itemCount: 3,
  checkedCount: 3,
};

const overview: IGroceryOverview = {
  open: [],
  completed: [past],
  tags: ["weekly"],
};

function storeOf(fields: Partial<GroceryOverviewStore> = {}) {
  return {
    isRefreshing: false,
    create: jest.fn(async () => "new"),
    copy: jest.fn(async () => "copied"),
    startFromTag: jest.fn(async () => "tagged"),
    ...fields,
  };
}

function render(store: Partial<GroceryOverviewStore> = storeOf()) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      MemoryRouter,
      { initialEntries: ["/groceries"] },
      createElement(
        GroceryOverviewStoreContext.Provider,
        { value: store as GroceryOverviewStore },
        createElement(
          GroceryOverviewContext.Provider,
          { value: { value: overview } },
          children,
        ),
      ),
    );
  return renderHook(
    () => ({ vm: useGroceryOverviewViewModel(), location: useLocation() }),
    { wrapper },
  );
}

describe("useGroceryOverviewViewModel", () => {
  it("passes the overview through", () => {
    const { result } = render();

    expect(result.current.vm).toMatchObject(overview);
    expect(result.current.vm.disabled).toBe(false);
  });

  it("opens a newly created list", async () => {
    const store = storeOf();
    const { result } = render(store);

    await act(async () => {
      await result.current.vm.create({ name: "Party" });
    });

    expect(store.create).toHaveBeenCalledWith({ name: "Party" });
    await waitFor(() =>
      expect(result.current.location.pathname).toBe("/groceries/new"),
    );
  });

  it("lets a failed create throw for the form", async () => {
    const error = new Error("500");
    const { result } = render(storeOf({ create: () => Promise.reject(error) }));

    await expect(result.current.vm.create({ name: "x" })).rejects.toBe(error);
    expect(result.current.location.pathname).toBe("/groceries");
  });

  it("opens a copy of a past trip", async () => {
    const store = storeOf();
    const { result } = render(store);

    await act(async () => {
      await expect(result.current.vm.copy(past)).resolves.toBeNull();
    });

    expect(store.copy).toHaveBeenCalledWith(past);
    await waitFor(() =>
      expect(result.current.location.pathname).toBe("/groceries/copied"),
    );
  });

  it("opens a list started from a tag", async () => {
    const store = storeOf();
    const { result } = render(store);

    await act(async () => {
      await result.current.vm.startFromTag("weekly");
    });

    expect(store.startFromTag).toHaveBeenCalledWith("weekly");
    await waitFor(() =>
      expect(result.current.location.pathname).toBe("/groceries/tagged"),
    );
  });

  it("resolves failed commands to messages and stays on the page", async () => {
    const { result } = render(
      storeOf({
        copy: () => Promise.reject(new Error("500")),
        startFromTag: () => Promise.reject(new StaleContextError("changed")),
      }),
    );

    await act(async () => {
      await expect(result.current.vm.copy(past)).resolves.toBe(
        "We couldn't start this list. Please try again.",
      );
    });
    await act(async () => {
      await expect(result.current.vm.startFromTag("weekly")).resolves.toBe(
        "Your household changed, so this change was not saved.",
      );
    });
    expect(result.current.location.pathname).toBe("/groceries");
  });

  it("is disabled while the store refreshes", () => {
    const { result } = render(storeOf({ isRefreshing: true }));

    expect(result.current.vm.disabled).toBe(true);
  });
});
