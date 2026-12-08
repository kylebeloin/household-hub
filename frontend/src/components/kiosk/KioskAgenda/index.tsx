import { useId, useState } from "react";
import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../../models";
import type { Temporal } from "../../../utils/time";
import {
  kioskDays,
  useKioskAgendaViewModel,
  type IKioskItem,
} from "../../../view-models/calendar";
import { IconButton } from "../../actions/IconButton";
import { PlusIcon } from "../../icons";
import { AvatarStack } from "../../user/AvatarStack";
import styles from "./styles.module.css";

/** Events shown per day of the week before "+N more". */
const dayLimit = 3;

type OnSelect = (occurrence: CalendarEventOccurrence, anchor: Element) => void;

interface IKioskAgendaProps {
  timeZone: string;
  now: Temporal.ZonedDateTime;
  calendars: ICalendar[];
  hiddenCalendarIds: string[];
  members: IHouseholdMember[];
  personId: string | null;
  onSelect: OnSelect;
  onAdd: (date: string, anchor: Element) => void;
}

interface IRowProps {
  item: IKioskItem;
  onSelect: OnSelect;
  className?: string;
}

/** One event on one line: start, title and who is going. */
function EventRow({ item, onSelect, className = styles.row }: IRowProps) {
  return (
    <button
      className={className}
      type="button"
      style={{ borderInlineStartColor: item.color }}
      onClick={(event) => onSelect(item.occurrence, event.currentTarget)}
    >
      <span className={styles.rowText}>
        <span className={styles.start}>{item.start}</span>
        <span className={styles.rowTitle}>{item.title}</span>
      </span>
      {item.attendees.length > 0 && (
        <AvatarStack members={item.attendees} label={item.attendeeNames} />
      )}
    </button>
  );
}

interface IFocusProps {
  item: IKioskItem & { relative: string };
  onSelect: OnSelect;
}

/** What is on now or next, large enough to read across the room. */
function FocusCard({ item, onSelect }: IFocusProps) {
  return (
    <button
      className={styles.focus}
      type="button"
      style={{ borderInlineStartColor: item.color }}
      onClick={(event) => onSelect(item.occurrence, event.currentTarget)}
    >
      <span className={styles.relative}>{item.relative}</span>
      <span className={styles.focusTitle}>{item.title}</span>
      <span className={styles.focusMeta}>
        {item.timeLabel}
        {item.location && ` · ${item.location}`}
      </span>
      {item.attendees.length > 0 && (
        <AvatarStack members={item.attendees} label={item.attendeeNames} />
      )}
    </button>
  );
}

/** Today around the present moment, then the rest of the week. Suspends until the events load. */
export function KioskAgenda({
  onSelect,
  onAdd,
  ...options
}: IKioskAgendaProps) {
  const vm = useKioskAgendaViewModel({ ...options, days: kioskDays });
  const todayId = useId();
  const weekId = useId();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const nothingLeft = !vm.focus.length && !vm.later.length;

  return (
    <div className={styles.columns}>
      <section className={styles.panel} aria-labelledby={todayId}>
        <header className={styles.panelHeader}>
          <h2 className={styles.heading} id={todayId}>
            Today
          </h2>
          <IconButton
            label="Add event today"
            onClick={(event) => onAdd(vm.date, event.currentTarget)}
          >
            <PlusIcon />
          </IconButton>
        </header>
        {vm.allDay.length > 0 && (
          <ul className={styles.chips} aria-label="All day">
            {vm.allDay.map((item) => (
              <li key={item.key}>
                <button
                  className={styles.chip}
                  type="button"
                  style={{ borderInlineStartColor: item.color }}
                  onClick={(event) =>
                    onSelect(item.occurrence, event.currentTarget)
                  }
                >
                  {item.title}
                </button>
              </li>
            ))}
          </ul>
        )}
        {vm.focus.map((item) => (
          <FocusCard key={item.key} item={item} onSelect={onSelect} />
        ))}
        {nothingLeft && <p className={styles.empty}>Nothing else today.</p>}
        {vm.later.length > 0 && (
          <>
            <h3 className={styles.subheading}>Later today</h3>
            <ul className={styles.list}>
              {vm.later.map((item) => (
                <li key={item.key}>
                  <EventRow item={item} onSelect={onSelect} />
                </li>
              ))}
            </ul>
          </>
        )}
        {vm.earlier.length > 0 && (
          <details className={styles.earlier}>
            <summary className={styles.summary}>
              {vm.earlier.length} earlier
            </summary>
            <ul className={styles.list}>
              {vm.earlier.map((item) => (
                <li key={item.key}>
                  <EventRow
                    item={item}
                    onSelect={onSelect}
                    className={styles.overRow}
                  />
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      <section className={styles.panel} aria-labelledby={weekId}>
        <h2 className={styles.heading} id={weekId}>
          This week
        </h2>
        <ol className={styles.days}>
          {vm.upcoming.map((day) => {
            const open = expanded.has(day.date);
            const shown = open ? day.items : day.items.slice(0, dayLimit);
            return (
              <li className={styles.day} key={day.date}>
                <h3 className={styles.dayLabel}>
                  {day.label}
                  {!day.items.length && (
                    <span className={styles.free}> · Free</span>
                  )}
                </h3>
                {shown.length > 0 && (
                  <ul className={styles.list}>
                    {shown.map((item) => (
                      <li key={item.key}>
                        <EventRow item={item} onSelect={onSelect} />
                      </li>
                    ))}
                  </ul>
                )}
                {day.items.length > dayLimit && (
                  <button
                    className={styles.more}
                    type="button"
                    aria-expanded={open}
                    onClick={() =>
                      setExpanded((current) => {
                        const next = new Set(current);
                        if (open) next.delete(day.date);
                        else next.add(day.date);
                        return next;
                      })
                    }
                  >
                    {open
                      ? "Show less"
                      : `+${day.items.length - dayLimit} more`}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
