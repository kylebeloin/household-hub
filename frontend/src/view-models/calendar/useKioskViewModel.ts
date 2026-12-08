import { useSearchParams } from "react-router";
import { calendars as calendarResource } from "../../contexts/calendar";
import {
  useCurrentHousehold,
  useResourceValue,
} from "../../contexts/household";
import { useSignedInUser } from "../../contexts/user";
import type { OverlayAnchor } from "../../utils/overlay";
import { Temporal, useNow } from "../../utils/time";
import {
  formatDay,
  formatTime,
  queryRange,
  viewerTimeZone,
} from "./calendarTime";
import { useEventEditor } from "./useEventEditor";

/** Today and the seven days after it. */
export const kioskDays = 8;

/** How often the kiosk reloads what it shows. */
export const kioskRefreshMs = 60_000;

/** The kiosk: a clock, today and the week ahead, and the event overlays. */
export function useKioskViewModel() {
  const user = useSignedInUser();
  const household = useCurrentHousehold();
  const calendars = useResourceValue(calendarResource);
  const events = useEventEditor();
  const timeZone = viewerTimeZone(user.settings.timezone, household.timezone);
  const now = useNow(timeZone);
  const today = now.toPlainDate();
  const hiddenCalendarIds = user.settings.hiddenCalendarIds;
  const hidden = new Set(hiddenCalendarIds);
  const [params, setParams] = useSearchParams();
  const requested = params.get("person");
  // A stale link to a former member shows everyone.
  const person =
    household.members.find((member) => member.id === requested) ?? null;

  return {
    timeZone,
    now,
    time: formatTime(now),
    /** For `<time dateTime>`. */
    isoTime: now.toPlainDateTime().toString({ smallestUnit: "minute" }),
    dateLabel: formatDay(today),
    range: queryRange(today, kioskDays, timeZone),
    calendars: calendars.map((calendar) => ({
      ...calendar,
      visible: !hidden.has(calendar.id),
    })),
    hiddenCalendarIds,
    members: household.members,
    /** Whose day the kiosk shows; `null` for everyone. */
    personId: person?.id ?? null,
    setPerson: (personId: string | null) =>
      setParams(personId ? { person: personId } : {}, { replace: true }),
    ...events,
    /** Quick create on `date`: today at the next hour while one is left, otherwise all-day. */
    add: (date: string, anchor: OverlayAnchor) => {
      const isToday = Temporal.PlainDate.from(date).equals(today);
      const time =
        isToday && now.hour < 23
          ? new Temporal.PlainTime(now.hour + 1).toString({
              smallestUnit: "minute",
            })
          : undefined;
      events.openQuickCreate(date, anchor, time);
    },
  };
}
