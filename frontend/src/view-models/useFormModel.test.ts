import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { useFormModel } from "./useFormModel";

interface IDraft {
  name: string;
  timezone: string;
  tags: string[];
}

const initialValues: IDraft = { name: "Alex", timezone: "", tags: ["a"] };
const normalize = (values: IDraft) => ({
  ...values,
  name: values.name.trim(),
  timezone: values.timezone.trim() || null,
});

describe("useFormModel", () => {
  it("compares normalized values and arrays against the baseline", async () => {
    const action = jest
      .fn<(values: Partial<ReturnType<typeof normalize>>) => Promise<void>>()
      .mockResolvedValue();
    const { result } = renderHook(() =>
      useFormModel({ initialValues, normalize, mode: "changes", action }),
    );

    act(() => result.current.patch({ name: " Alex ", tags: ["a"] }));
    await act(async () => {
      expect(await result.current.submit()).toEqual({
        message: undefined,
        skipped: true,
      });
    });
    expect(action).not.toHaveBeenCalled();

    act(() => result.current.patch({ name: "Sam", timezone: " UTC " }));
    await act(async () => result.current.submit());
    expect(action).toHaveBeenCalledWith({ name: "Sam", timezone: "UTC" });
    await act(async () => result.current.submit());
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("keeps the baseline on failure and validates the full normalized draft", async () => {
    const action = jest.fn(async () => ({ error: "Not saved" }));
    const validate = jest
      .fn<(values: ReturnType<typeof normalize>) => string | null>()
      .mockReturnValue("Invalid");
    const { result } = renderHook(() =>
      useFormModel({
        initialValues,
        normalize,
        mode: "changes",
        action,
        validate,
      }),
    );
    act(() => result.current.set("timezone", " UTC "));
    expect(result.current.validate()).toBe("Invalid");
    expect(validate).toHaveBeenCalledWith({
      name: "Alex",
      timezone: "UTC",
      tags: ["a"],
    });
    await act(async () => result.current.submit());
    await act(async () => result.current.submit());
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("supports full-payload submissions", async () => {
    const action = jest
      .fn<(values: ReturnType<typeof normalize>) => Promise<void>>()
      .mockResolvedValue();
    const { result } = renderHook(() =>
      useFormModel({ initialValues, normalize, mode: "all", action }),
    );
    await act(async () => result.current.submit());
    expect(action).toHaveBeenCalledWith({
      name: "Alex",
      timezone: null,
      tags: ["a"],
    });
  });

  it("keeps later edits dirty while a previous submission is pending", async () => {
    let finishSave = () => {};
    const pendingSave = new Promise<void>((resolve) => {
      finishSave = resolve;
    });
    const action = jest
      .fn<(values: Partial<ReturnType<typeof normalize>>) => Promise<void>>()
      .mockReturnValueOnce(pendingSave)
      .mockResolvedValue();
    const { result } = renderHook(() =>
      useFormModel({ initialValues, normalize, mode: "changes", action }),
    );

    act(() => result.current.set("name", "Sam"));
    let submission: ReturnType<typeof result.current.submit>;
    act(() => {
      submission = result.current.submit();
    });
    act(() => result.current.set("timezone", "UTC"));
    await act(async () => {
      finishSave();
      await submission;
    });
    await act(async () => result.current.submit());
    expect(action).toHaveBeenLastCalledWith({ timezone: "UTC" });
  });
});
