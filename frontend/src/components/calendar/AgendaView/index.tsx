import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import {
  useAgendaViewModel,
  type IAgendaItem,
} from "../../../view-models/calendar";
import { withSkeleton } from "../../loading";
import { AgendaItemSkeleton } from "./Skeleton";
import styles from "./styles.module.css";

interface IAgendaViewProps {
  timeZone: string;
  start: string;
  days: number;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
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
            {[item.location, item.calendarName, item.recurrence]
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
export function AgendaView({ onSelect, ...options }: IAgendaViewProps) {
  const vm = useAgendaViewModel(options);
  if (!vm.days.length)
    return <p className={styles.empty}>Nothing planned for these days.</p>;
  return (
    <ol className={styles.days}>
      {vm.days.map((day) => (
        <li className={styles.day} key={day.date}>
          <h3 className={styles.dayHeading}>
            {day.label}
            {day.isToday && <span className={styles.today}>Today</span>}
          </h3>
          <ul className={styles.items}>
            {day.items.map((item) => (
              <AgendaItem key={item.key} item={item} onSelect={onSelect} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
