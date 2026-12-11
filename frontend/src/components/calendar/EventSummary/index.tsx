import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../../models";
import { eventSummary } from "../../../view-models/calendar";
import { AvatarStack } from "../../user/AvatarStack";
import { Button } from "../../actions/Button";
import { ReadOnlyMark } from "../ReadOnlyMark";
import styles from "./styles.module.css";

interface IEventSummaryProps {
  occurrence: CalendarEventOccurrence;
  timeZone: string;
  calendars: ICalendar[];
  members: IHouseholdMember[];
  onEdit: () => void;
  onDelete: () => void;
}

/** What a tapped event is, with Edit and Delete; the popover's title is the event's. */
export function EventSummary({
  onEdit,
  onDelete,
  ...options
}: IEventSummaryProps) {
  const summary = eventSummary(options);
  return (
    <>
      <dl className={styles.details}>
        <dt className={styles.term}>When</dt>
        <dd className={styles.value}>
          {summary.when}
          {summary.zoneNote && (
            <span className={styles.muted}> · {summary.zoneNote}</span>
          )}
        </dd>
        {summary.recurrence && (
          <>
            <dt className={styles.term}>Repeats</dt>
            <dd className={styles.value}>{summary.recurrence}</dd>
          </>
        )}
        <dt className={styles.term}>Calendar</dt>
        <dd className={styles.value}>
          <span
            className={styles.swatch}
            style={{ backgroundColor: summary.color }}
            aria-hidden="true"
          />
          {summary.calendarName} {summary.readOnly && <ReadOnlyMark />}
        </dd>
        {summary.location && (
          <>
            <dt className={styles.term}>Where</dt>
            <dd className={styles.value}>{summary.location}</dd>
          </>
        )}
        {summary.attendeeNames && (
          <>
            <dt className={styles.term}>Who</dt>
            <dd className={styles.value}>
              <AvatarStack
                members={summary.attendees}
                label={summary.attendeeNames}
              />
            </dd>
          </>
        )}
      </dl>
      {!summary.readOnly && (
        <div className={styles.actions}>
          <Button
            className={styles.action}
            variant="primary"
            type="button"
            onClick={onEdit}
          >
            Edit
          </Button>
          <Button
            className={styles.action}
            variant="danger-outline"
            type="button"
            onClick={onDelete}
          >
            Delete
          </Button>
        </div>
      )}
    </>
  );
}
