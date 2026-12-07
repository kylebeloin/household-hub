import { useId } from "react";
import type { CalendarEventOccurrence, ICalendar } from "../../../models";
import type { Temporal } from "../../../utils/time";
import {
  KioskEventState,
  kioskDays,
  useKioskAgendaViewModel,
  type IAgendaItem,
} from "../../../view-models/calendar";
import { Tooltip } from "../../overlays";
import styles from "./styles.module.css";

interface IKioskAgendaProps {
  timeZone: string;
  now: Temporal.ZonedDateTime;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  onSelect: (occurrence: CalendarEventOccurrence, anchor: Element) => void;
  onAdd: (date: string, anchor: Element) => void;
}

interface IAddButtonProps {
  label: string;
  onClick: (anchor: Element) => void;
}

function AddButton({ label, onClick }: IAddButtonProps) {
  return (
    <Tooltip content={label}>
      {(trigger) => (
        <button
          {...trigger}
          className={styles.add}
          type="button"
          aria-label={label}
          onClick={(event) => onClick(event.currentTarget)}
        >
          +
        </button>
      )}
    </Tooltip>
  );
}

interface IEventButtonProps {
  item: IAgendaItem;
  className: string;
  badge?: string;
  onSelect: IKioskAgendaProps["onSelect"];
}

function EventButton({ item, className, badge, onSelect }: IEventButtonProps) {
  return (
    <button
      className={className}
      type="button"
      style={{ borderInlineStartColor: item.color }}
      onClick={(event) => onSelect(item.occurrence, event.currentTarget)}
    >
      <span className={styles.time}>
        {item.timeLabel}
        {badge && <span className={styles.badge}>{badge}</span>}
      </span>
      <span className={styles.title}>{item.title}</span>
      {item.location && <span className={styles.details}>{item.location}</span>}
    </button>
  );
}

/** Today in detail, then each of the following days. Suspends until the events load. */
export function KioskAgenda({
  onSelect,
  onAdd,
  ...options
}: IKioskAgendaProps) {
  const vm = useKioskAgendaViewModel({ ...options, days: kioskDays });
  const todayId = useId();
  const weekId = useId();
  const stateClass = {
    [KioskEventState.Over]: styles.over,
    [KioskEventState.Now]: styles.now,
    [KioskEventState.Later]: "",
  };

  return (
    <div className={styles.columns}>
      <section className={styles.panel} aria-labelledby={todayId}>
        <header className={styles.panelHeader}>
          <h2 className={styles.heading} id={todayId}>
            Today
          </h2>
          <AddButton
            label="Add event today"
            onClick={(anchor) => onAdd(vm.date, anchor)}
          />
        </header>
        {vm.today.length ? (
          <ul className={styles.list}>
            {vm.today.map((item) => (
              <li key={item.key}>
                <EventButton
                  item={item}
                  className={`${styles.event} ${stateClass[item.state]}`}
                  badge={item.state === KioskEventState.Now ? "Now" : undefined}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>Nothing planned today.</p>
        )}
      </section>
      <section className={styles.panel} aria-labelledby={weekId}>
        <h2 className={styles.heading} id={weekId}>
          Next 7 days
        </h2>
        <ol className={styles.list}>
          {vm.upcoming.map((day) => (
            <li className={styles.day} key={day.date}>
              <div className={styles.dayHeader}>
                <h3 className={styles.dayLabel}>{day.label}</h3>
                {!day.items.length && (
                  <span className={styles.free}>Nothing planned</span>
                )}
                <AddButton
                  label={`Add event on ${day.label}`}
                  onClick={(anchor) => onAdd(day.date, anchor)}
                />
              </div>
              {day.items.length > 0 && (
                <ul className={styles.list}>
                  {day.items.map((item) => (
                    <li key={item.key}>
                      <EventButton
                        item={item}
                        className={styles.compact}
                        onSelect={onSelect}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
