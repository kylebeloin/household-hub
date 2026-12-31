import { type ReactNode, useLayoutEffect, useRef, ViewTransition } from "react";
import { useCurrentHousehold } from "../../../contexts/household";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import { classes } from "../../../utils/styles/classes";
import { scrollContainer } from "../../../utils/viewport";
import {
  type agendaHeading,
  CalendarTransition,
  useAgendaViewModel,
  type IAgendaDay,
  type IAgendaItem,
} from "../../../view-models/calendar";
import { RepeatIcon } from "../../icons";
import { withSkeleton } from "../../loading";
import { AvatarStack } from "../../user/AvatarStack";
import { ReadOnlyMark } from "../ReadOnlyMark";
import { AgendaItemSkeleton } from "./Skeleton";
import styles from "./styles.module.css";

interface IAgendaViewProps {
  timeZone: string;
  start: string;
  days: number;
  /** The day to keep in view, `YYYY-MM-DD`; the first listed day by default. */
  focus?: string;
  /** Lets days move between lists, and to and from the month grid's selected day. */
  transitionDays?: boolean;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
}

/** How far down the scrollport the focused day sits, so earlier days stay in sight above it. */
const focusOffset = 1 / 3;

/** Stops following the page's size once it has had time to settle, or the user scrolls. */
const settleTime = 1000;
const userScrolls = ["wheel", "touchstart", "keydown"] as const;

const agendaMove = {
  [CalendarTransition.MonthToList]: "calendar-agenda-move",
  [CalendarTransition.MonthToGrid]: "calendar-agenda-move",
  [CalendarTransition.ChangeList]: "calendar-agenda-move",
  default: "none",
};

const agendaEnter = {
  [CalendarTransition.MonthToList]: "calendar-agenda-enter",
  [CalendarTransition.ChangeList]: "calendar-agenda-enter",
  default: "none",
};

const agendaExit = {
  [CalendarTransition.MonthToGrid]: "calendar-agenda-exit",
  [CalendarTransition.ChangeList]: "calendar-agenda-exit",
  default: "none",
};

/** Names a listed day so it moves between lists and to and from the month grid's selected day. */
export function AgendaDayTransition({
  date,
  children,
}: {
  date: string;
  children: ReactNode;
}) {
  return (
    <ViewTransition
      name={`calendar-agenda-${date}`}
      default="none"
      share={agendaMove}
      update={agendaMove}
      enter={agendaEnter}
      exit={agendaExit}
    >
      {children}
    </ViewTransition>
  );
}

export function AgendaHeading({
  date,
  label,
  dateLabel,
}: ReturnType<typeof agendaHeading>) {
  return (
    <h3 className={styles.dayHeading}>
      {label} {dateLabel && <time dateTime={date}>{dateLabel}</time>}
    </h3>
  );
}

interface IAgendaItemProps {
  item: IAgendaItem;
  shareAllDay: boolean;
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
}

function AgendaItemContent({ item, shareAllDay, onSelect }: IAgendaItemProps) {
  const { members } = useCurrentHousehold();
  const attendees = members.filter((member) =>
    item.occurrence.attendeeUserIds.includes(member.id),
  );
  return (
    <li className={styles.entry}>
      <button
        className={styles.item}
        type="button"
        onClick={(event) => onSelect(item.occurrence, event.currentTarget)}
      >
        <span className={styles.time}>
          <span className={shareAllDay ? styles.hidden : undefined}>
            {item.dateSpan ?? item.startTime ?? item.timeLabel}
          </span>
        </span>
        <span className={styles.body}>
          <span
            className={classes(styles.title, item.readOnly && styles.readOnly)}
          >
            {item.title}
          </span>
          {item.dateSpan && item.startTime && (
            <span className={styles.details}>{item.timeLabel}</span>
          )}
        </span>
        <span className={styles.meta}>
          {item.calendarName && (
            <span
              className={styles.source}
              style={{ backgroundColor: item.color }}
              role="img"
              aria-label={`${item.calendarName} calendar`}
            />
          )}
          {item.recurrence && (
            <span
              className={styles.repeat}
              role="img"
              aria-label={item.recurrence}
            >
              <RepeatIcon />
            </span>
          )}
          {item.readOnly && <ReadOnlyMark />}
          {attendees.length > 0 && (
            <AvatarStack
              members={attendees.slice(0, 2)}
              label={attendees.map((member) => member.displayName).join(", ")}
            />
          )}
          {attendees.length > 2 && (
            <span aria-hidden="true">+{attendees.length - 2}</span>
          )}
        </span>
      </button>
    </li>
  );
}

export const AgendaItem = withSkeleton(
  AgendaItemContent,
  AgendaItemSkeleton,
  "item",
);

export function AgendaDay({
  day,
  onSelect,
}: {
  day: IAgendaDay;
  onSelect: IAgendaViewProps["onSelect"];
}) {
  return (
    <>
      <AgendaHeading {...day} />
      {day.items.length ? (
        <ul className={styles.items}>
          {day.items.map((item, index) => (
            <AgendaItem
              key={item.key}
              item={item}
              onSelect={onSelect}
              shareAllDay={
                item.occurrence.allDay &&
                !item.dateSpan &&
                index > 0 &&
                day.items[index - 1].occurrence.allDay &&
                !day.items[index - 1].dateSpan
              }
            />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>Nothing planned for this day.</p>
      )}
    </>
  );
}

/** The range's occurrences as a list of days. Suspends until they load. */
export function AgendaView({
  onSelect,
  transitionDays = false,
  ...options
}: IAgendaViewProps) {
  const vm = useAgendaViewModel(options);
  const focused = useRef<HTMLLIElement>(null);

  // Runs before the view transition's new snapshot, so focused days move to where they'll rest.
  useLayoutEffect(() => {
    const element = focused.current;
    if (!element) return;
    const container = scrollContainer(element);
    const target =
      container.scrollTop +
      element.getBoundingClientRect().top -
      container.getBoundingClientRect().top -
      container.clientHeight * focusOffset;
    container.scrollTop = target;
    if (container.scrollTop >= target - 1) return;

    // A page card growing to fit the list caps the scroll until it settles.
    const observer = new ResizeObserver(() => {
      container.scrollTop = target;
      if (container.scrollTop >= target - 1) stop();
    });
    const timeout = setTimeout(stop, settleTime);
    function stop() {
      observer.disconnect();
      clearTimeout(timeout);
      for (const type of userScrolls) container.removeEventListener(type, stop);
    }
    for (const child of container.children) observer.observe(child);
    for (const type of userScrolls)
      container.addEventListener(type, stop, { passive: true });
    return stop;
  }, [vm.focusDate, options.start, options.days]);

  return !vm.days.length ? (
    <p className={styles.empty}>
      {options.days === 1
        ? "Nothing planned for this day."
        : "Nothing planned for these days."}
    </p>
  ) : (
    <ol className={styles.days}>
      {vm.days.map((day) => {
        const item = (
          <li
            className={styles.day}
            key={day.date}
            ref={day.date === vm.focusDate ? focused : undefined}
          >
            <AgendaDay day={day} onSelect={onSelect} />
          </li>
        );
        return transitionDays ? (
          <AgendaDayTransition key={day.date} date={day.date}>
            {item}
          </AgendaDayTransition>
        ) : (
          item
        );
      })}
    </ol>
  );
}
