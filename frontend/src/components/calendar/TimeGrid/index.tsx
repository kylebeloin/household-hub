import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  ViewTransition,
  type CSSProperties,
  type MouseEvent,
} from "react";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import type { IOverlayRect } from "../../../utils/overlay";
import { classes } from "../../../utils/styles/classes";
import {
  CalendarTransition,
  useTimeGridViewModel,
  type ITimeGridChip,
} from "../../../view-models/calendar";
import { RepeatIcon } from "../../icons";
import { CalendarDateStrip } from "../CalendarDateStrip";
import { CalendarDayTransition } from "../CalendarDateStrip/dayExpansion";
import { ReadOnlyMark } from "../ReadOnlyMark";
import styles from "./styles.module.css";

/** The hour scrolled into view when the grid opens and today is not shown. */
const defaultHour = 7;
/** Clicking empty time picks the slot it falls in, rounded down to this many minutes. */
const slotMinutes = 30;
const scrollerUpdate = {
  [CalendarTransition.ExpandDays]: "calendar-timeline",
  default: "none",
};

interface ITimeGridProps {
  timeZone: string;
  start: string;
  days: number;
  transitionDays?: boolean;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
  /** Adds an event at the tapped slot; `anchor` is the point tapped. */
  onCreate: (date: string, time: string, anchor: IOverlayRect) => void;
  /** Opens a date from a column heading. */
  onShowDay: (date: string) => void;
}

function EventTitle({ chip }: { chip: ITimeGridChip }) {
  return (
    <span className={styles.caption}>
      <span className={styles.blockTitle}>{chip.title}</span>
      {chip.readOnly && <ReadOnlyMark />}
      {chip.occurrence.rrule && (
        <span className={styles.repeat}>
          <RepeatIcon />
        </span>
      )}
      {chip.showSource && <span className={styles.source} />}
    </span>
  );
}

function eventLabel(chip: ITimeGridChip) {
  return [
    chip.label,
    chip.readOnly && "Read-only",
    chip.occurrence.rrule && "Repeating",
  ]
    .filter(Boolean)
    .join(", ");
}

function slotAt(event: MouseEvent<HTMLDivElement>): string {
  const bounds = event.currentTarget.getBoundingClientRect();
  const fraction = (event.clientY - bounds.top) / bounds.height;
  const minutes = Math.floor((fraction * 24 * 60) / slotMinutes) * slotMinutes;
  const clamped = Math.min(24 * 60 - slotMinutes, Math.max(0, minutes));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** A week or day of hours: an all-day row, then timed events placed by time, side by side where they overlap. */
export function TimeGrid({
  onSelect,
  onCreate,
  onShowDay,
  transitionDays,
  ...options
}: ITimeGridProps) {
  const vm = useTimeGridViewModel(options);
  const scroller = useRef<HTMLDivElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const hourLabel = useRef<HTMLLIElement>(null);
  const previous = useRef<{ days: number; top: number } | null>(null);

  const scrollToInitialHour = useEffectEvent(() => {
    const element = scroller.current;
    if (!element || !timeline.current) return;
    const initialHour =
      vm.nowTop === null
        ? defaultHour
        : Math.max(0, Math.floor((vm.nowTop * 24) / 100) - 2);
    // Leave the first hour label clear of the scroller's top edge.
    element.scrollTop =
      (timeline.current.offsetHeight * Math.max(0, initialHour - 0.25)) / 24;
  });

  // Runs after every commit, so it always knows where the scroller sat before this one.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top;
    const last = previous.current;
    previous.current = { days: options.days, top };
    if (last?.days === options.days) return;
    if (transitionDays && last?.days === 1) {
      // Expanding can add or remove the all-day row and move the scroller. Scroll by
      // the same amount so the hours stay put while the row covers or uncovers them.
      element.scrollTop += top - last.top;
    } else {
      scrollToInitialHour();
    }
  });

  const scrollport = (
    <div className={styles.scroller} ref={scroller}>
      <div className={styles.body} ref={timeline}>
        <ol className={styles.hours} aria-hidden="true">
          {vm.hours.map((hour, index) => (
            <li
              className={styles.hour}
              key={index}
              ref={index === 0 ? hourLabel : undefined}
            >
              {index % 2 === 0 ? hour.full : null}
            </li>
          ))}
        </ol>
        {vm.days.map((day, index) => {
          const column = (
            <div
              className={styles.column}
              key={day.date}
              role="group"
              aria-label={day.label}
              onClick={(event) => {
                if (event.target === event.currentTarget)
                  onCreate(day.date, slotAt(event), {
                    top: event.clientY,
                    left: event.clientX,
                    width: 0,
                    height: 0,
                  });
              }}
            >
              {vm.nowTop !== null && (
                <div
                  className={styles.now}
                  data-first={index === 0}
                  style={{ top: `${vm.nowTop}%` }}
                  aria-hidden="true"
                />
              )}
              <ul className={styles.blocks}>
                {day.blocks.map((block) => (
                  <li key={block.key}>
                    <button
                      className={styles.block}
                      style={
                        {
                          "--chip-color": block.color,
                          top: `${block.top}%`,
                          height: `${block.height}%`,
                          left: `${block.left}%`,
                          width: `${block.width}%`,
                        } as CSSProperties
                      }
                      type="button"
                      aria-label={eventLabel(block)}
                      data-read-only={block.readOnly}
                      onClick={(event) =>
                        onSelect(block.occurrence, event.currentTarget)
                      }
                    >
                      <EventTitle chip={block} />
                      {options.days === 1 && (
                        <span className={styles.blockTime}>
                          {block.startTime}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
          return transitionDays ? (
            <CalendarDayTransition key={day.date} part="column" date={day.date}>
              {column}
            </CalendarDayTransition>
          ) : (
            column
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className={styles.grid}
      data-fill-height=""
      style={{ "--days": options.days } as CSSProperties}
    >
      <CalendarDateStrip
        label="Choose day"
        days={vm.days}
        className={classes(
          styles.headings,
          options.days === 1 && styles.singleHeading,
        )}
        transitionDays={transitionDays}
        onChooseDate={options.days > 1 ? onShowDay : undefined}
      />
      {vm.hasAllDay && (
        <div
          className={classes(
            styles.allDay,
            options.days === 1 && styles.singleAllDay,
          )}
        >
          <ul className={styles.bands} aria-label="All day">
            {vm.bands.map((chip) => (
              <li
                key={chip.key}
                style={{
                  gridColumn: `${chip.column} / span ${chip.span}`,
                }}
              >
                <button
                  className={styles.chip}
                  style={{ "--chip-color": chip.color } as CSSProperties}
                  data-read-only={chip.readOnly}
                  type="button"
                  aria-label={eventLabel(chip)}
                  onClick={(event) =>
                    onSelect(chip.occurrence, event.currentTarget)
                  }
                >
                  <EventTitle chip={chip} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={styles.border}></div>
      {transitionDays ? (
        <ViewTransition
          name="calendar-timeline"
          default="none"
          update={scrollerUpdate}
        >
          {scrollport}
        </ViewTransition>
      ) : (
        scrollport
      )}
    </div>
  );
}
