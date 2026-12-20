import { createRequire } from "node:module";
import type ICALModule from "ical.js" with { "resolution-mode": "import" };
import { tryCatch } from "../utils/tryCatch";
import { FeedError, FeedErrorKind } from "./FeedError";
import type { IImportedEvent } from "./IImportedEvent";

// ical.js types are ESM-only; its CommonJS build is the same API.
const ICAL = createRequire(__filename)("ical.js") as typeof ICALModule;

type Event = InstanceType<typeof ICAL.Event>;
type Time = InstanceType<typeof ICAL.Time>;

export interface IImportRange {
  from: Date;
  to: Date;
}

const maxEvents = 5000;
// Stops a series that starts long ago, or repeats every second, from expanding without bound.
const maxIterationsPerSeries = 20_000;
const maxTitle = 200;
const maxLocation = 500;
const fallbackTitle = "Busy";
const defaultDurationMs = 30 * 60_000;

function isTimeZone(id: string): boolean {
  return !tryCatch(() => Temporal.Now.zonedDateTimeISO(id))[1];
}

function clip(value: string | null | undefined, max: number): string | null {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max).trim() : null;
}

function dateOf(time: Time): string {
  return time.toString().slice(0, 10);
}

/**
 * The instant a time denotes. ical.js resolves zones that the feed defines; a
 * TZID it does not define is read as an IANA zone, and a floating time is
 * taken to be in the household's zone.
 */
function instantOf(
  time: Time,
  tzid: string | null,
  fallbackZone: string,
): Date {
  if (time.zone?.tzid !== "floating") return time.toJSDate();
  const zone = tzid && isTimeZone(tzid) ? tzid : fallbackZone;
  const local = Temporal.PlainDateTime.from({
    year: time.year,
    month: time.month,
    day: time.day,
    hour: time.hour,
    minute: time.minute,
    second: time.second,
  });
  return new Date(local.toZonedDateTime(zone).epochMilliseconds);
}

function tzidOf(event: Event, property: "dtstart" | "dtend"): string | null {
  const value = event.component
    .getFirstProperty(property)
    ?.getParameter("tzid");
  return typeof value === "string" ? value : null;
}

function toImported(
  remoteId: string,
  item: Event,
  start: Time,
  end: Time,
  fallbackZone: string,
): IImportedEvent {
  const title = clip(item.summary, maxTitle) ?? fallbackTitle;
  const location = clip(item.location, maxLocation);
  if (start.isDate) {
    const startDate = dateOf(start);
    let endDate = end.isDate ? dateOf(end) : startDate;
    if (endDate <= startDate) {
      endDate = Temporal.PlainDate.from(startDate).add({ days: 1 }).toString();
    }
    return { remoteId, title, location, allDay: true, startDate, endDate };
  }
  const startsAt = instantOf(start, tzidOf(item, "dtstart"), fallbackZone);
  let endsAt = instantOf(
    end,
    tzidOf(item, "dtend") ?? tzidOf(item, "dtstart"),
    fallbackZone,
  );
  if (endsAt <= startsAt) {
    endsAt = new Date(startsAt.getTime() + defaultDurationMs);
  }
  return { remoteId, title, location, allDay: false, startsAt, endsAt };
}

// Covers the widest UTC offsets, since a floating or zoned date is read before its zone is known.
const prefilterMarginMs = 2 * 24 * 60 * 60_000;
const veventBlock = /BEGIN:VEVENT\r?\n[\s\S]*?END:VEVENT(\r?\n)?/g;
const datedLine = /^(DTSTART|DTEND|RECURRENCE-ID)[;:].*$/gm;

function compactDate(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}

/**
 * Drops events that certainly lie outside `range` before ical.js builds the
 * whole feed in memory; Google feeds hold years of history. Anything recurring
 * or unclear is kept for the real parse.
 */
function withoutDistantEvents(text: string, range: IImportRange): string {
  const lo = compactDate(new Date(range.from.getTime() - prefilterMarginMs));
  const hi = compactDate(new Date(range.to.getTime() + prefilterMarginMs));
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  return unfolded.replace(veventBlock, (block) => {
    if (/^(RDATE|DURATION)[;:]/m.test(block)) return block;
    const dates = [...block.matchAll(datedLine)].map(([line]) =>
      line.slice(line.lastIndexOf(":") + 1, line.lastIndexOf(":") + 9),
    );
    const rule = /^RRULE[;:].*$/m.exec(block)?.[0];
    if (rule) {
      const until = /UNTIL=(\d{8})/.exec(rule)?.[1];
      if (!until) return block;
      dates.push(until);
    }
    if (!dates.length || dates.some((date) => !/^\d{8}$/.test(date))) {
      return block;
    }
    const outside =
      dates.every((date) => date < lo) || dates.every((date) => date > hi);
    return outside ? "" : block;
  });
}

function overlaps(event: IImportedEvent, range: IImportRange): boolean {
  if (event.allDay) {
    const from = range.from.toISOString().slice(0, 10);
    const to = range.to.toISOString().slice(0, 10);
    return event.endDate > from && event.startDate <= to;
  }
  return event.endsAt > range.from && event.startsAt < range.to;
}

/**
 * Reads the events of an iCalendar feed that overlap `range`. Series are
 * expanded into their occurrences, with cancelled (EXDATE) and moved or
 * edited (RECURRENCE-ID) instances applied.
 */
export function parseIcs(
  text: string,
  range: IImportRange,
  fallbackZone: string,
): IImportedEvent[] {
  const [root, error] = tryCatch(
    () => new ICAL.Component(ICAL.parse(withoutDistantEvents(text, range))),
  );
  if (error || root.name !== "vcalendar") {
    throw new FeedError(
      "The calendar could not be read.",
      FeedErrorKind.unparsable,
    );
  }
  for (const zone of root.getAllSubcomponents("vtimezone")) {
    tryCatch(() => ICAL.TimezoneService.register(zone));
  }

  const masters = new Map<string, Event>();
  const exceptions: Event[] = [];
  for (const component of root.getAllSubcomponents("vevent")) {
    const [event] = tryCatch(() => new ICAL.Event(component));
    if (!event?.uid || !event.startDate) continue;
    if (component.hasProperty("recurrence-id")) exceptions.push(event);
    else masters.set(event.uid, event);
  }
  const orphans: Event[] = [];
  for (const exception of exceptions) {
    const master = masters.get(exception.uid);
    if (master?.isRecurring()) master.relateException(exception);
    else orphans.push(exception);
  }

  const events: IImportedEvent[] = [];
  const add = (event: IImportedEvent) => {
    if (overlaps(event, range)) events.push(event);
    if (events.length > maxEvents) {
      throw new FeedError(
        "The calendar has too many events to import.",
        FeedErrorKind.tooManyEvents,
      );
    }
  };
  const rangeEnd = ICAL.Time.fromJSDate(range.to, true);

  for (const event of masters.values()) {
    if (!event.isRecurring()) {
      add(
        toImported(
          event.uid,
          event,
          event.startDate,
          event.endDate,
          fallbackZone,
        ),
      );
      continue;
    }
    const iterator = event.iterator();
    let iterations = 0;
    for (let next = iterator.next(); next; next = iterator.next()) {
      if (next.compare(rangeEnd) > 0) break;
      if (++iterations > maxIterationsPerSeries) break;
      const details = event.getOccurrenceDetails(next);
      add(
        toImported(
          `${event.uid}/${details.recurrenceId.toString()}`,
          details.item,
          details.startDate,
          details.endDate,
          fallbackZone,
        ),
      );
    }
  }
  for (const orphan of orphans) {
    add(
      toImported(
        `${orphan.uid}/${orphan.recurrenceId.toString()}`,
        orphan,
        orphan.startDate,
        orphan.endDate,
        fallbackZone,
      ),
    );
  }
  return events;
}
