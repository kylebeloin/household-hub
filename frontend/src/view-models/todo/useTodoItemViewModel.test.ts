import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ContextType, type ReactNode } from "react";
import { TodosStoreContext } from "../../contexts/todo/TodosContext";
import type { ITodoItem } from "../../models";
import { StaleContextError } from "../../services/errors";
import { useTodoItemViewModel } from "./useTodoItemViewModel";

type TodoStore = NonNullable<ContextType<typeof TodosStoreContext>>;

const todo = (completedAt: string | null = null): ITodoItem => ({
  id: "t1",
  listId: "list-1",
  title: "Call the plumber",
  assigneeUserId: null,
  createdBy: "alex",
  completedAt,
  completedBy: completedAt ? "alex" : null,
  dueAt: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

function storeOf(fields: Partial<TodoStore> = {}) {
  return {
    isRefreshing: false,
    update: jest.fn<TodoStore["update"]>(),
    remove: jest.fn<TodoStore["remove"]>(),
    ...fields,
  };
}

function render(item: ITodoItem, store: Partial<TodoStore>) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      TodosStoreContext.Provider,
      { value: store as TodoStore },
      children,
    );
  return renderHook(() => useTodoItemViewModel(item), { wrapper });
}

describe("useTodoItemViewModel", () => {
  it("toggles an open to-do done and a done one open", async () => {
    const store = storeOf();
    const open = render(todo(), store);
    const done = render(todo("2026-12-08T09:00:00Z"), store);

    expect(open.result.current.isDone).toBe(false);
    expect(done.result.current.isDone).toBe(true);
    await act(async () => {
      await expect(open.result.current.toggle()).resolves.toBeNull();
      await expect(done.result.current.toggle()).resolves.toBeNull();
    });

    expect(store.update).toHaveBeenNthCalledWith(1, "t1", { completed: true });
    expect(store.update).toHaveBeenNthCalledWith(2, "t1", {
      completed: false,
    });
  });

  it("reopens, assigns, renames and removes", async () => {
    const store = storeOf();
    const { result } = render(todo(), store);

    await act(async () => {
      await result.current.reopen();
    });
    await act(async () => {
      await result.current.assign("sam");
    });
    await act(async () => {
      await result.current.rename("Call the electrician");
    });
    await act(async () => {
      await result.current.remove();
    });

    expect(jest.mocked(store.update).mock.calls).toEqual([
      ["t1", { completed: false }],
      ["t1", { assigneeUserId: "sam" }],
      ["t1", { title: "Call the electrician" }],
    ]);
    expect(store.remove).toHaveBeenCalledWith("t1");
  });

  it("resolves a failure to a message and shows an inline error", async () => {
    const { result } = render(
      todo(),
      storeOf({ remove: () => Promise.reject(new Error("500")) }),
    );
    expect(result.current.error).toBe("");

    await act(async () => {
      await expect(result.current.remove()).resolves.toBe(
        "We couldn't change this to-do. Please try again.",
      );
    });
    expect(result.current.error).toBe(
      "Unable to change this to-do. Please try again.",
    );
  });

  it("explains a stale household without an inline error and stays usable", async () => {
    const update = jest
      .fn<TodoStore["update"]>()
      .mockRejectedValueOnce(new StaleContextError("changed"));
    const { result } = render(todo(), storeOf({ update }));

    await act(async () => {
      await expect(result.current.toggle()).resolves.toBe(
        "Your household changed, so this change was not saved.",
      );
    });
    expect(result.current.error).toBe("");

    await act(async () => {
      await expect(result.current.toggle()).resolves.toBeNull();
    });
    expect(update).toHaveBeenCalledTimes(2);
  });

  it("is disabled while a command runs or the store refreshes", async () => {
    let finish!: () => void;
    const { result } = render(
      todo(),
      storeOf({
        remove: () => new Promise<void>((resolve) => (finish = resolve)),
      }),
    );

    let removed!: Promise<string | null>;
    act(() => {
      removed = result.current.remove();
    });
    expect(result.current.disabled).toBe(true);
    await act(async () => {
      finish();
      await removed;
    });
    expect(result.current.disabled).toBe(false);

    expect(
      render(todo(), storeOf({ isRefreshing: true })).result.current.disabled,
    ).toBe(true);
  });
});
