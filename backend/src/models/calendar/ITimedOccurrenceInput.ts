/** Fields an override may change on a single timed occurrence. */
export interface ITimedOccurrenceInput {
  title: string;
  location?: string | null;
  allDay: false;
  startsAt: string;
  endsAt: string;
}
