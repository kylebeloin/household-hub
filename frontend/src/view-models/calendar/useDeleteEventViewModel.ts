import { useState } from "react";
import { calendarEvents } from "../../contexts/calendar";
import { useResourceStore } from "../../contexts/household";
import type { CalendarEventOccurrence } from "../../models";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";
import { EditScope } from "./EditScope";

const prompts: Record<EditScope, string> = {
  [EditScope.This]: "Delete this occurrence?",
  [EditScope.Following]: "Delete this and all following occurrences?",
  [EditScope.All]: "Delete this event?",
};

/** Deleting an occurrence, the ones after it, or the whole series. */
export function useDeleteEventViewModel(occurrence: CalendarEventOccurrence) {
  const store = useResourceStore(calendarEvents);
  const isRecurring = !!occurrence.rrule;
  const [scope, setScope] = useState<EditScope>(
    isRecurring ? EditScope.This : EditScope.All,
  );
  const [error, setError] = useState("");
  const { isPending, submit, reset } = useSubmission<void>();

  /** Resolves to `true` when deleted; otherwise the error shows in `error`. */
  async function remove(): Promise<boolean> {
    const { id, originalStart } = occurrence;
    setError("");
    const result = await submit(() =>
      !isRecurring || scope === EditScope.All
        ? store.remove(id)
        : scope === EditScope.This
          ? store.cancelOccurrence(id, originalStart)
          : store.deleteFollowing(id, originalStart),
    );
    if (!result) return false;
    const failure = result[1];
    if (!failure) return true;
    // The store reloads the household; a retry must still run.
    if (failure instanceof StaleContextError) {
      reset();
      setError("Your household changed, so this event was not deleted.");
    } else {
      setError("We couldn't delete this event. Please try again.");
    }
    return false;
  }

  return {
    title: occurrence.title,
    isRecurring,
    scope,
    setScope,
    prompt: prompts[scope],
    error,
    isPending,
    remove,
  };
}
