import { describe, expect, it } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import type { ChangeEvent } from "react";
import { useFormInput } from "./useFormInput";

interface IFields {
  name: string;
  note: string;
  count: number;
}

const defaults: IFields = { name: "Milk", note: "", count: 1 };

const changeTo = (value: string) =>
  ({ target: { value } }) as ChangeEvent<HTMLInputElement>;

describe("useFormInput", () => {
  it("seeds the values from the first defaults only", () => {
    const { result, rerender } = renderHook(
      (props: IFields) => useFormInput(props),
      { initialProps: defaults },
    );

    rerender({ name: "Eggs", note: "x", count: 9 });

    expect(result.current.values).toEqual(defaults);
  });

  it("sets one field and keeps the others", () => {
    const { result } = renderHook(() => useFormInput(defaults));

    act(() => result.current.set("count", 3));

    expect(result.current.values).toEqual({ ...defaults, count: 3 });
  });

  it("keeps the same object when a field is set to its current value", () => {
    const { result } = renderHook(() => useFormInput(defaults));
    const before = result.current.values;

    act(() => result.current.set("name", "Milk"));

    expect(result.current.values).toBe(before);
  });

  it("patches several fields at once", () => {
    const { result } = renderHook(() => useFormInput(defaults));

    act(() => result.current.patch({ name: "Bread", note: "sliced" }));

    expect(result.current.values).toEqual({
      name: "Bread",
      note: "sliced",
      count: 1,
    });
  });

  it("resets to the seed values, or to given values", () => {
    const { result } = renderHook(() => useFormInput(defaults));

    act(() => result.current.patch({ name: "Bread", count: 4 }));
    act(() => result.current.reset());
    expect(result.current.values).toEqual(defaults);

    const next = { name: "Jam", note: "", count: 2 };
    act(() => result.current.reset(next));
    expect(result.current.values).toEqual(next);
  });

  it("binds a string field to a control", () => {
    const { result } = renderHook(() => useFormInput(defaults));
    const bound = result.current.bind("note");

    expect(bound.name).toBe("note");
    expect(bound.value).toBe("");

    act(() => bound.onChange(changeTo("organic")));

    expect(result.current.values.note).toBe("organic");
    expect(result.current.bind("note").value).toBe("organic");
  });
});
