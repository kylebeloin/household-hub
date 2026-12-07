import { useEffect, useState } from "react";
import { Temporal } from "temporal-polyfill";

const minuteMs = 60_000;

/** The current time in `timeZone`, updated on each minute boundary so a clock never lags. */
export function useNow(timeZone: string): Temporal.ZonedDateTime {
  const [now, setNow] = useState(() => Temporal.Now.zonedDateTimeISO(timeZone));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Temporal.Now.zonedDateTimeISO(timeZone));
      timer = setTimeout(tick, minuteMs - (Date.now() % minuteMs));
    };
    tick();
    return () => clearTimeout(timer);
  }, [timeZone]);

  return now;
}
