import { MultiDayStripFallback } from "./MultiDayStrip/Fallback";
import { SingleDayStripFallback } from "./SingleDayStrip/Fallback";

export function CalendarDateStripFallback({
  days,
  className,
}: {
  days: number;
  className?: string;
}) {
  return days === 1 ? (
    <SingleDayStripFallback className={className} />
  ) : (
    <MultiDayStripFallback days={days} className={className} />
  );
}
