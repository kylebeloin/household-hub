import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import type { IOverlayRect } from "../../../utils/overlay";
import {
  useTimeGridViewModel,
  type ITimeGridChip,
} from "../../../view-models/calendar";
import { RepeatIcon } from "../../icons";
import { CalendarDateStrip } from "../CalendarDateStrip";
import { ReadOnlyMark } from "../ReadOnlyMark";
import styles from "./styles.module.css";

/** The hour scrolled into view when the grid opens and today is not shown. */
const defaultHour = 7;
/** Clicking empty time picks the slot it falls in, rounded down to this many minutes. */
const slotMinutes = 30;

interface ITimeGridProps {
  timeZone: string;
  start: string;
  days: number;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
  /** Adds an event at the tapped slot; `anchor` is the point tapped. */
  onCreate: (date: string, time: string, anchor: IOverlayRect) => void;
  /** Opens a date from a column heading or the Day week strip. */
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
  ...options
}: ITimeGridProps) {
  const vm = useTimeGridViewModel(options);
  const scroller = useRef<HTMLDivElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const hourLabel = useRef<HTMLLIElement>(null);
  const [initialHour] = useState(() =>
    vm.nowTop === null
      ? defaultHour
      : Math.max(0, Math.floor((vm.nowTop * 24) / 100) - 2),
  );
  // When the whole day fits, setting scrollTop never fires a scroll event.
  const [firstHour, setFirstHour] = useState(0);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !timeline.current) return;
    // Leave the first hour label clear of the scroller's top edge.
    element.scrollTop =
      (timeline.current.offsetHeight * Math.max(0, initialHour - 0.25)) / 24;
  }, [initialHour]);

  return (
    <div
      className={styles.grid}
      data-fill-height=""
      style={{ "--days": options.days } as CSSProperties}
    >
      <CalendarDateStrip
        label="Choose day"
        days={vm.week ?? vm.days}
        className={vm.week ? undefined : styles.headings}
        onChooseDate={onShowDay}
      />
      {vm.hasAllDay && (
        <div className={styles.allDay}>
          <span className={styles.gutterLabel}>All day</span>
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
      <div
        className={styles.scroller}
        ref={scroller}
        onScroll={(event) => {
          const height = timeline.current?.offsetHeight;
          if (!height || !hourLabel.current) return;
          const top = event.currentTarget.scrollTop;
          // Labels straddle their hour line. Advance as soon as the top one is clipped.
          const halfLabel = hourLabel.current.offsetHeight / 2;
          setFirstHour(
            top <= 0 ? 0 : Math.ceil(((top + halfLabel) * 24) / height),
          );
        }}
      >
        <div className={styles.body} ref={timeline}>
          <ol className={styles.hours} aria-hidden="true">
            {vm.hours.map((hour, index) => (
              <li
                className={styles.hour}
                key={index}
                ref={index === 0 ? hourLabel : undefined}
              >
                {index === firstHour ? hour.full : hour.short}
              </li>
            ))}
          </ol>
          {vm.days.map((day, index) => (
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
              {index === 0 && vm.nowTop !== null && (
                <div
                  className={styles.now}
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
                      {vm.week && (
                        <span className={styles.blockTime}>
                          {block.startTime}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
