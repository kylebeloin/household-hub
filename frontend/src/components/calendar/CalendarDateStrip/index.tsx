import type { ITimeGridDay } from "../../../view-models/calendar";
import { MultiDayStrip } from "./MultiDayStrip";
import { SingleDayStrip } from "./SingleDayStrip";

interface ICalendarDateStripProps {
  days: ITimeGridDay[];
  label: string;
  className?: string;
  transitionDays?: boolean;
  onChooseDate?: (date: string) => void;
}

export function CalendarDateStrip({
  days,
  onChooseDate,
  ...props
}: ICalendarDateStripProps) {
  return days.length === 1 ? (
    <SingleDayStrip day={days[0]} {...props} />
  ) : (
    <MultiDayStrip days={days} onChooseDate={onChooseDate} {...props} />
  );
}
