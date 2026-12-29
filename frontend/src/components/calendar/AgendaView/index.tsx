import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import {
  type agendaHeading,
  type agendaWeek,
  useAgendaViewModel,
  type IAgendaItem,
} from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import { withSkeleton } from "../../loading";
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
  onChooseDate?: (date: string) => void;
}

export function AgendaWeek({ week, onChooseDate }: IAgendaWeekProps) {
  return (
    <nav className={styles.week} aria-label="Agenda week">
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
  label,
  dateLabel,
}: ReturnType<typeof agendaHeading>) {
  return (
    <h3 className={styles.dayHeading}>
      {label}{" "}
      <time dateTime={date} className={styles.date}>
        {dateLabel}
      </time>
    </h3>
  );
}

interface IAgendaItemProps {
  item: IAgendaItem;
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
}

function AgendaItemContent({ item, onSelect }: IAgendaItemProps) {
  return (
    <li className={styles.entry}>
      <button
        className={styles.item}
        type="button"
        onClick={(event) => onSelect(item.occurrence, event.currentTarget)}
      >
        <span
          className={styles.swatch}
          style={{ backgroundColor: item.color }}
          aria-hidden="true"
        />
        <span className={styles.time}>{item.timeLabel}</span>
        <span className={styles.body}>
          <span className={styles.title}>{item.title}</span>
          <span className={styles.details}>
            {[item.dateSpan, item.location, item.calendarName, item.recurrence]
              .filter(Boolean)
              .join(" · ")}
          </span>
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
                {day.items.map((item) => (
                  <AgendaItem key={item.key} item={item} onSelect={onSelect} />
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
