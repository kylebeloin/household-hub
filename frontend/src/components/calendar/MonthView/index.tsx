import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import {
  useMonthViewModel,
  type IMonthDay,
} from "../../../view-models/calendar";
import { classes } from "../../../utils/styles/classes";
import { readableTextColor } from "../../../utils/styles/readableTextColor";
import { scrollContainer } from "../../../utils/viewport";
import { AgendaDay, AgendaDayTransition } from "../AgendaView";
import { CalendarDate, CalendarWeekday } from "../CalendarDate";
import styles from "./styles.module.css";

interface IMonthViewProps {
  timeZone: string;
  start: string;
  days: number;
  selectedDate: string | null;
  onChooseDate: (date: string) => void;
  month: string;
  label: string;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
  /** Adds an all-day event on `date`, beside `anchor`. */
  onCreate: (date: string, anchor: Element) => void;
  onShowDay: (date: string) => void;
  /** Lets the phone grid's date numbers move to and from the timeline headings. */
  transitionDays?: boolean;
}

function cellClass(day: IMonthDay): string {
  return classes(styles.cell, !day.inMonth && styles.outside);
}

/** Enter selects the focused day's agenda on phones and adds an event on wider screens. */
export function MonthView({
  label,
  onChooseDate,
  onSelect,
  onCreate,
  onShowDay,
  transitionDays = false,
  ...options
}: IMonthViewProps) {
  const vm = useMonthViewModel(options);
  const compact = vm.agenda !== null;
  const cells = useRef(new Map<string, HTMLDivElement>());
  const gridElement = useRef<HTMLDivElement>(null);

  // A list scrolled down the month opens its grid back at the top.
  useLayoutEffect(() => {
    if (gridElement.current) scrollContainer(gridElement.current).scrollTop = 0;
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, date: string) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (compact) onChooseDate(date);
      else onCreate(date, event.currentTarget);
      return;
    }
    const next = vm.cellAfterKey(event.key);
    if (!next) return;
    event.preventDefault();
    cells.current.get(next)?.focus();
  }

  const grid = (
    <div
      ref={gridElement}
      className={styles.grid}
      role="grid"
      aria-label={label}
      onBlur={(event) => {
        if (compact && !event.currentTarget.contains(event.relatedTarget))
          vm.setActiveDate(null);
      }}
    >
      <div className={styles.header} role="row">
        {vm.weekdays.map((weekday) => (
          <div
            className={styles.weekday}
            role="columnheader"
            key={weekday.long}
            aria-label={weekday.long}
          >
            <CalendarWeekday weekday={weekday.narrow} />
          </div>
        ))}
      </div>
      <div className={styles.weeks} role="rowgroup">
        {vm.weeks.map((week) => (
          <div className={styles.row} role="row" key={week[0].date}>
            {week.map((day) => {
              const isActive = day.date === vm.activeDate;
              const selected = day.date === options.selectedDate;
              const tabIndex = isActive ? 0 : -1;
              const count = day.chips.length + day.moreCount;
              return (
                <div
                  className={cellClass(day)}
                  role="gridcell"
                  key={day.date}
                  ref={(element) => {
                    if (element) cells.current.set(day.date, element);
                    else cells.current.delete(day.date);
                  }}
                  tabIndex={tabIndex}
                  aria-selected={compact ? selected : undefined}
                  aria-current={day.isToday ? "date" : undefined}
                  aria-label={`${day.label}${day.isToday ? ", today" : ""}, ${
                    count === 1 ? "1 event" : `${count} events`
                  }`}
                  onFocus={() => vm.setActiveDate(day.date)}
                  onKeyDown={(event) => onKeyDown(event, day.date)}
                  onClick={compact ? () => onChooseDate(day.date) : undefined}
                >
                  {compact ? (
                    <CalendarDate
                      day={day.dayNumber}
                      isToday={day.isToday}
                      selected={selected}
                      dots={day.chips}
                      transitionDate={transitionDays ? day.date : undefined}
                    />
                  ) : (
                    <>
                      <button
                        className={styles.dayNumber}
                        type="button"
                        tabIndex={tabIndex}
                        aria-label={`Add event on ${day.label}`}
                        onClick={(event) =>
                          onCreate(day.date, event.currentTarget)
                        }
                      >
                        <CalendarDate
                          day={day.dayNumber}
                          isToday={day.isToday}
                        />
                      </button>
                      <ul className={styles.chips}>
                        {day.chips.map((chip) => (
                          <li key={chip.key}>
                            <button
                              className={classes(
                                styles.chip,
                                chip.time ? styles.timed : styles.allDay,
                                chip.continuesBefore && styles.fromBefore,
                                chip.continuesAfter && styles.intoAfter,
                              )}
                              style={
                                {
                                  "--chip-color": chip.color,
                                  "--chip-text": readableTextColor(chip.color),
                                } as CSSProperties
                              }
                              type="button"
                              tabIndex={tabIndex}
                              aria-label={chip.label}
                              onClick={(event) =>
                                onSelect(chip.occurrence, event.currentTarget)
                              }
                            >
                              {chip.time && (
                                <span className={styles.chipTime}>
                                  {chip.time}
                                </span>
                              )}
                              <span className={styles.chipTitle}>
                                {chip.title}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                      {day.moreCount > 0 && (
                        <button
                          className={styles.more}
                          type="button"
                          tabIndex={tabIndex}
                          aria-label={`${day.moreCount} more on ${day.label}`}
                          onClick={() => onShowDay(day.date)}
                        >
                          +{day.moreCount}
                          <span className={styles.moreWord}> more</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  const agenda = vm.agenda && (
    <div className={styles.agenda}>
      <AgendaDay day={vm.agenda} onSelect={onSelect} />
    </div>
  );

  return (
    <>
      {grid}
      {vm.agenda &&
        (transitionDays ? (
          // Keyed so React releases the old day's name when the selection changes.
          <AgendaDayTransition key={vm.agenda.date} date={vm.agenda.date}>
            {agenda}
          </AgendaDayTransition>
        ) : (
          agenda
        ))}
    </>
  );
}
