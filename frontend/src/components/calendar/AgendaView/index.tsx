import { useCurrentHousehold } from "../../../contexts/household";
import { useTheme } from "../../../contexts/theme";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import { classes } from "../../../utils/styles/classes";
import {
  type agendaHeading,
  type agendaWeek,
  useAgendaViewModel,
  type IAgendaItem,
} from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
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
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onChooseDate: (date: string) => void;
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
}

interface IAgendaWeekProps {
  week: ReturnType<typeof agendaWeek>;
  label?: string;
  onChooseDate?: (date: string) => void;
}

export function AgendaWeek({
  week,
  label = "Agenda week",
  onChooseDate,
}: IAgendaWeekProps) {
  return (
    <nav className={styles.week} aria-label={label}>
      {week.map((day) => (
        <Button
          key={day.date}
          variant="plain"
          type="button"
          className={styles.weekDay}
          aria-label={`${day.label}${day.hasEvents ? ", has events" : ""}`}
          aria-pressed={day.selected}
          disabled={!onChooseDate}
          onClick={() => onChooseDate?.(day.date)}
        >
          {day.weekday}
          <span className={styles.number}>{day.dayNumber}</span>
          {day.hasEvents && <span className={styles.mark} />}
        </Button>
      ))}
    </nav>
  );
}

export function AgendaHeading({
  date,
  isToday,
  label,
  dateLabel,
}: ReturnType<typeof agendaHeading>) {
  return (
    <h3 className={styles.dayHeading}>
      {label}{" "}
      <time dateTime={date} className={styles.date} data-today={isToday}>
        {dateLabel}
      </time>
    </h3>
  );
}

interface IAgendaItemProps {
  item: IAgendaItem;
  shareAllDay: boolean;
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
}

function AuroraEvent({
  item,
  shareAllDay,
}: Pick<IAgendaItemProps, "item" | "shareAllDay">) {
  const { members } = useCurrentHousehold();
  const attendees = members.filter((member) =>
    item.occurrence.attendeeUserIds.includes(member.id),
  );
  return (
    <>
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
    </>
  );
}

function AgendaItemContent({ item, shareAllDay, onSelect }: IAgendaItemProps) {
  const aurora = useTheme().family === "aurora";
  return (
    <li className={styles.entry}>
      <button
        className={styles.item}
        type="button"
        onClick={(event) => onSelect(item.occurrence, event.currentTarget)}
      >
        {aurora ? (
          <AuroraEvent item={item} shareAllDay={shareAllDay} />
        ) : (
          <>
            <span
              className={styles.swatch}
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            <span className={styles.time}>{item.timeLabel}</span>
            <span className={styles.body}>
              <span className={styles.title}>{item.title}</span>
              <span className={styles.details}>
                {[
                  item.dateSpan,
                  item.location,
                  item.calendarName,
                  item.recurrence,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
          </>
        )}
      </button>
    </li>
  );
}

export const AgendaItem = withSkeleton(
  AgendaItemContent,
  AgendaItemSkeleton,
  "item",
);

/** The range's occurrences as a list of days. Suspends until they load. */
export function AgendaView({
  onSelect,
  onChooseDate,
  ...options
}: IAgendaViewProps) {
  const vm = useAgendaViewModel(options);
  return (
    <>
      <AgendaWeek week={vm.week} onChooseDate={onChooseDate} />
      {!vm.days.length ? (
        <p className={styles.empty}>Nothing planned for these days.</p>
      ) : (
        <ol className={styles.days}>
          {vm.days.map((day) => (
            <li className={styles.day} key={day.date}>
              <AgendaHeading {...day} />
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
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
