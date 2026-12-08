import { calendars as calendarResource } from "../../contexts/calendar";
import {
  useCurrentHousehold,
  useResourceStore,
  useResourceValue,
} from "../../contexts/household";
import type { ICalendar, ICalendarInput } from "../../models";
import { StaleContextError } from "../../services/errors";
import { useSubmission } from "../useSubmission";

/** Colours offered to a new calendar, first unused one first. */
export const calendarPalette = [
  "#3b82f6",
  "#ef4444",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
] as const;

/** Creating, renaming, recolouring, reassigning and deleting the household's calendars. */
export function useCalendarManagerViewModel() {
  const household = useCurrentHousehold();
  const calendars = useResourceValue(calendarResource);
  const store = useResourceStore(calendarResource);
  const { isPending, submit, reset } = useSubmission<void>();

  const used = new Set(calendars.map((calendar) => calendar.color));
  const members = household.members;
  const ownerOf = (calendar: ICalendar) =>
    members.find((member) => member.id === calendar.ownerUserId) ?? null;

  function ownerName(calendar: ICalendar): string {
    if (!calendar.ownerUserId) return "Shared";
    const owner = ownerOf(calendar);
    return owner ? `${owner.displayName}'s` : "Former member's";
  }

  /** Resolves to an error message, or `null` when it was deleted or did not run. */
  async function remove(calendarId: string): Promise<string | null> {
    const result = await submit(() => store.remove(calendarId));
    const error = result?.[1];
    if (!error) return null;
    // The store reloads the household; later deletes must still run.
    if (error instanceof StaleContextError) {
      reset();
      return "Your household changed, so this calendar was not deleted.";
    }
    return "We couldn't delete this calendar. Please try again.";
  }

  return {
    calendars: calendars.map((calendar) => ({
      calendar,
      owner: ownerOf(calendar),
      ownerLabel: ownerName(calendar),
    })),
    members,
    nextColor:
      calendarPalette.find((color) => !used.has(color)) ?? calendarPalette[0],
    busy: isPending || store.isRefreshing,
    create: (input: ICalendarInput) => store.create(input),
    update: (calendarId: string, input: ICalendarInput) =>
      store.update(calendarId, input),
    remove,
  };
}
