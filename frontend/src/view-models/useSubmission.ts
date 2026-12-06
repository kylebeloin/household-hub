import { useReducer, useRef } from "react";
import { StaleContextError } from "../services/errors";
import type { Result } from "../utils/types";
import { tryCatch } from "../utils/tryCatch";

export type SubmissionState<T> =
  | { status: "idle" }
  | { status: "invalid"; message: string }
  | { status: "pending" }
  | { status: "succeeded"; data: T }
  | { status: "failed"; error: Error }
  | { status: "stale"; error: StaleContextError };

type SubmissionAction<T> =
  | { type: "invalid"; message: string }
  | { type: "started" }
  | { type: "succeeded"; data: T }
  | { type: "failed"; error: Error }
  | { type: "reset" };

/** Stale is terminal until `reset`, and a result only lands on a pending submission. */
function reduce<T>(
  state: SubmissionState<T>,
  action: SubmissionAction<T>,
): SubmissionState<T> {
  if (action.type === "reset") return { status: "idle" };
  if (state.status === "stale") return state;
  const isPending = state.status === "pending";
  switch (action.type) {
    case "invalid":
      return isPending ? state : { status: "invalid", message: action.message };
    case "started":
      return isPending ? state : { status: "pending" };
    case "succeeded":
      return isPending ? { status: "succeeded", data: action.data } : state;
    case "failed":
      if (!isPending) return state;
      return action.error instanceof StaleContextError
        ? { status: "stale", error: action.error }
        : { status: "failed", error: action.error };
  }
}

/**
 * Tracks one write at a time as a single state: validation rejected, pending,
 * then succeeded, failed, or stale (the server says the data it targeted
 * changed). It renders nothing and knows no wording; callers map the state to UI.
 */
export function useSubmission<T>() {
  const [state, dispatch] = useReducer(reduce<T>, { status: "idle" });
  // Synchronous mirror of `pending`: two submits in one tick both see the old state.
  const inFlight = useRef(false);

  /** Resolves to `null` when nothing ran: invalid, already running, or stale. */
  async function submit(
    action: () => Promise<T>,
    validate?: () => string | null,
  ): Promise<Result<T> | null> {
    if (inFlight.current || state.status === "stale") return null;
    const invalid = validate?.() ?? null;
    if (invalid) {
      dispatch({ type: "invalid", message: invalid });
      return null;
    }
    inFlight.current = true;
    dispatch({ type: "started" });
    const result = await tryCatch(action);
    inFlight.current = false;
    const [data, error] = result;
    dispatch(error ? { type: "failed", error } : { type: "succeeded", data });
    return result;
  }

  return {
    state,
    isPending: state.status === "pending",
    isStale: state.status === "stale",
    submit,
    reset: () => dispatch({ type: "reset" }),
  };
}
