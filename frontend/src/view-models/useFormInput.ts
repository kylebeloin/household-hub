import { useCallback, useReducer, useState, type ChangeEvent } from "react";

type StringKeys<T> = {
  [K in keyof T]: T[K] extends string ? K : never;
}[keyof T];

type Patch<T> = Partial<T> | ((current: T) => Partial<T>);

type FormInputAction<T> =
  | { type: "set"; name: keyof T; value: T[keyof T] }
  | { type: "patch"; values: Patch<T> }
  | { type: "reset"; values: T };

function reduce<T extends object>(state: T, action: FormInputAction<T>): T {
  switch (action.type) {
    case "set":
      return Object.is(state[action.name], action.value)
        ? state
        : { ...state, [action.name]: action.value };
    case "patch":
      return {
        ...state,
        ...(typeof action.values === "function"
          ? action.values(state)
          : action.values),
      };
    case "reset":
      return action.values;
  }
}

/** Holds the values of a form's fields as one typed object, seeded from `defaults`. */
export function useFormInput<T extends object>(defaults: T) {
  const [initial] = useState(defaults);
  const [values, dispatch] = useReducer(reduce<T>, initial);

  const set = useCallback(
    <K extends keyof T>(name: K, value: T[K]) =>
      dispatch({ type: "set", name, value }),
    [],
  );

  const patch = useCallback(
    (next: Patch<T>) => dispatch({ type: "patch", values: next }),
    [],
  );

  /** Restores the seed values, or `next` when given. */
  const reset = useCallback(
    (next?: T) => dispatch({ type: "reset", values: next ?? initial }),
    [initial],
  );

  /** Props that wire a text-like control to the string field `name`. */
  function bind<K extends StringKeys<T>>(name: K) {
    return {
      name,
      value: values[name] as string,
      onChange: (
        event: ChangeEvent<
          HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >,
      ) => set(name, event.target.value as T[K]),
    };
  }

  return { values, set, patch, reset, bind };
}
