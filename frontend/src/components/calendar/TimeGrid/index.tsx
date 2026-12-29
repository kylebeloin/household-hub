import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { useTheme } from "../../../contexts/theme";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import type { IOverlayRect } from "../../../utils/overlay";
import {
  useTimeGridViewModel,
  type ITimeGridChip,
} from "../../../view-models/calendar";
import { classes } from "../../../utils/styles/classes";
import { readableTextColor } from "../../../utils/styles/readableTextColor";
import { RepeatIcon } from "../../icons";
import { AgendaWeek } from "../AgendaView";
import { ReadOnlyMark } from "../ReadOnlyMark";
import styles from "./styles.module.css";

/** The hour scrolled into view when the grid opens and today is not shown. */
const firstVisibleHour = 7;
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
  onShowDay?: (date: string) => void;
}

function AuroraTitle({ chip }: { chip: ITimeGridChip }) {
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
  const aurora = useTheme().family === "aurora";
  const vm = useTimeGridViewModel({ ...options, aurora });
  const scroller = useRef<HTMLDivElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const initialTop = useRef(vm.nowTop);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    if (aurora && timeline.current) {
      // Leave the first hour label clear of the sticky header.
      const hour =
        initialTop.current === null
          ? firstVisibleHour
          : Math.floor((initialTop.current * 24) / 100) - 2;
      element.scrollTop =
        (timeline.current.offsetHeight * Math.max(0, hour - 0.25)) / 24;
      return;
    }
    const body = element.scrollHeight;
    const hour =
      initialTop.current === null
        ? firstVisibleHour
        : Math.max(0, (initialTop.current / 100) * 24 - 1);
    element.scrollTop = (body * hour) / 24;
  }, [aurora]);

  return (
    <>
      {vm.week && (
        <AgendaWeek
          label="Choose day"
          week={vm.week}
          onChooseDate={onShowDay}
        />
      )}
      <div
        className={styles.scroller}
        data-single={options.days === 1}
        data-away={vm.nowTop === null}
        ref={scroller}
        style={{ "--days": options.days } as CSSProperties}
      >
        <div className={styles.sticky}>
          {!vm.week && (
            <div className={styles.row}>
              <span className={styles.gutter} />
              {vm.days.map((day) => {
                const heading = (
                  <>
                    <span className={styles.weekday}>{day.weekday}</span>
                    <span className={styles.dayNumber}>{day.dayNumber}</span>
                  </>
                );
                return (
                  <div
                    className={classes(
                      styles.dayHead,
                      day.isToday && styles.today,
                    )}
                    key={day.date}
                  >
                    {onShowDay ? (
                      <button
                        className={styles.dayButton}
                        type="button"
                        aria-label={`Show ${day.label}`}
                        onClick={() => onShowDay(day.date)}
                      >
                        {heading}
                      </button>
                    ) : (
                      <span className={styles.dayButton} aria-label={day.label}>
                        {heading}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {vm.hasAllDay &&
            (aurora ? (
              <div className={styles.row}>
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
                        <AuroraTitle chip={chip} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className={styles.row}>
                <span className={styles.gutterLabel}>All day</span>
                {vm.days.map((day) => (
                  <ul
                    className={styles.allDay}
                    key={day.date}
                    aria-label={`All day, ${day.label}`}
                  >
                    {day.allDay.map((chip) => (
                      <li key={chip.key}>
                        <button
                          className={styles.chip}
                          style={
                            {
                              "--chip-color": chip.color,
                              "--chip-text": readableTextColor(chip.color),
                            } as CSSProperties
                          }
                          type="button"
                          aria-label={chip.label}
                          onClick={(event) =>
                            onSelect(chip.occurrence, event.currentTarget)
                          }
                        >
                          {chip.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            ))}
        </div>
        <div className={styles.body} ref={timeline}>
          <ol className={styles.hours} aria-hidden="true">
            {vm.hours.map((hour, index) => (
              <li className={styles.hour} key={hour}>
                {index > 0 && hour}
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
              {(aurora ? index === 0 : day.isToday) && vm.nowTop !== null && (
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
                      aria-label={aurora ? eventLabel(block) : block.label}
                      data-read-only={block.readOnly}
                      onClick={(event) =>
                        onSelect(block.occurrence, event.currentTarget)
                      }
                    >
                      {aurora ? (
                        <>
                          <AuroraTitle chip={block} />
                          {vm.week && (
                            <span className={styles.blockTime}>
                              {block.startTime}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <span className={styles.blockTitle}>
                            {block.title}
                          </span>
                          <span className={styles.blockTime}>{block.time}</span>
                        </>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
