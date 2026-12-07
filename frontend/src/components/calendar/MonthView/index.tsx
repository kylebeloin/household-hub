import {
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import {
  useMonthViewModel,
  type IMonthDay,
} from "../../../view-models/calendar";
import styles from "./styles.module.css";

interface IMonthViewProps {
  timeZone: string;
  start: string;
  month: string;
  label: string;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onSelect: (occurrence: CalendarEventOccurrence) => void;
  onCreate: (date: string) => void;
  onShowDay: (date: string) => void;
}

function cellClass(day: IMonthDay): string {
  return [
    styles.cell,
    day.inMonth ? "" : styles.outside,
    day.isToday ? styles.today : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** A six-week month grid. Arrow keys, Home and End move between days; Enter adds an event on the focused day. */
export function MonthView({
  label,
  onSelect,
  onCreate,
  onShowDay,
  ...options
}: IMonthViewProps) {
  const vm = useMonthViewModel(options);
  const cells = useRef(new Map<string, HTMLDivElement>());
  const moveFocus = useRef(false);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    cells.current.get(vm.activeDate)?.focus();
  }, [vm.activeDate]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, date: string) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onCreate(date);
      return;
    }
    const next = vm.cellAfterKey(event.key);
    if (!next) return;
    event.preventDefault();
    moveFocus.current = true;
    vm.setActiveDate(next);
  }

  return (
    <div className={styles.grid} role="grid" aria-label={label}>
      <div className={styles.row} role="row">
        {vm.weekdays.map((weekday) => (
          <div
            className={styles.weekday}
            role="columnheader"
            key={weekday.long}
            aria-label={weekday.long}
          >
            {weekday.short}
          </div>
        ))}
      </div>
      {vm.weeks.map((week) => (
        <div className={styles.row} role="row" key={week[0].date}>
          {week.map((day) => {
            const isActive = day.date === vm.activeDate;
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
                aria-label={`${day.label}${day.isToday ? ", today" : ""}, ${
                  count === 1 ? "1 event" : `${count} events`
                }`}
                onFocus={() => vm.setActiveDate(day.date)}
                onKeyDown={(event) => onKeyDown(event, day.date)}
              >
                <button
                  className={styles.dayNumber}
                  type="button"
                  tabIndex={tabIndex}
                  aria-label={`Add event on ${day.label}`}
                  onClick={() => onCreate(day.date)}
                >
                  {day.dayNumber}
                </button>
                <ul className={styles.chips}>
                  {day.chips.map((chip) => (
                    <li key={chip.key}>
                      <button
                        className={[
                          styles.chip,
                          chip.time ? styles.timed : styles.allDay,
                          chip.continuesBefore ? styles.fromBefore : "",
                          chip.continuesAfter ? styles.intoAfter : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        style={{ "--chip-color": chip.color } as CSSProperties}
                        type="button"
                        tabIndex={tabIndex}
                        aria-label={chip.label}
                        onClick={() => onSelect(chip.occurrence)}
                      >
                        {chip.time && (
                          <span className={styles.chipTime}>{chip.time}</span>
                        )}
                        <span className={styles.chipTitle}>{chip.title}</span>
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
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
