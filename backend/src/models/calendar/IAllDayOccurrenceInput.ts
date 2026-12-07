/** Fields an override may change on a single all-day occurrence. */
export interface IAllDayOccurrenceInput {
  title: string;
  location?: string | null;
  allDay: true;
  startDate: string;
  endDate: string;
}
