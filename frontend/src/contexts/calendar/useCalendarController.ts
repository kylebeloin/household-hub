import type { ICalendar, ICalendarInput, ICalendarUpdate } from "../../models";
import { CalendarService } from "../../services/calendar";
import { useHouseholdResource, type HouseholdLoader } from "../household";

const listCalendars: HouseholdLoader<ICalendar[]> = (household, signal) =>
  CalendarService.list(household.id, signal);

/** Owns the household's calendars resource and the writes that change it. */
export function useCalendarController() {
  const { household, write, promise, refresh, isRefreshing } =
    useHouseholdResource("calendars", listCalendars);
  const id = household.id;

  return {
    promise,
    refresh,
    isRefreshing,
    create: (input: ICalendarInput) =>
      write(() => CalendarService.create(id, input)),
    update: (calendarId: string, input: ICalendarUpdate) =>
      write(() => CalendarService.update(id, calendarId, input)),
    /** Also deletes the calendar's events; views drop them because their calendar is gone. */
    remove: (calendarId: string) =>
      write(() => CalendarService.remove(id, calendarId)),
  };
}

export type CalendarStore = ReturnType<typeof useCalendarController>;
