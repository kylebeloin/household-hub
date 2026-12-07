/** Where a calendar's events come from; external calendars are mirrored from a provider. */
export const CalendarSource = {
  Local: "local",
  External: "external",
} as const;

export type CalendarSource =
  (typeof CalendarSource)[keyof typeof CalendarSource];
