import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../../models";
import { eventSummary } from "../../../view-models/calendar";
import { AvatarStack } from "../../user/AvatarStack";
import { Button } from "../../actions/Button";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import {
  CalendarIcon,
  ClockIcon,
  LocationIcon,
  RepeatIcon,
  UsersIcon,
} from "../../icons";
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
      <FormGroup>
        <FormRow icon={<ClockIcon />}>
          <dl className={styles.details}>
            <dt className={styles.term}>When</dt>
            <dd className={styles.value}>
              {summary.when}
              {summary.zoneNote && (
                <span className={styles.muted}> · {summary.zoneNote}</span>
              )}
            </dd>
          </dl>
        </FormRow>
        {summary.recurrence && (
          <FormRow icon={<RepeatIcon />}>
            <dl className={styles.details}>
              <dt className={styles.term}>Repeats</dt>
              <dd className={styles.value}>{summary.recurrence}</dd>
            </dl>
          </FormRow>
        )}
        <FormRow icon={<CalendarIcon />}>
          <dl className={styles.details}>
            <dt className={styles.term}>Calendar</dt>
            <dd className={styles.value}>
              <span
                className={styles.swatch}
                style={{ backgroundColor: summary.color }}
                aria-hidden="true"
              />
              {summary.calendarName} {summary.readOnly && <ReadOnlyMark />}
            </dd>
          </dl>
        </FormRow>
        {summary.location && (
          <FormRow icon={<LocationIcon />}>
            <dl className={styles.details}>
              <dt className={styles.term}>Where</dt>
              <dd className={styles.value}>{summary.location}</dd>
            </dl>
          </FormRow>
        )}
        {summary.attendeeNames && (
          <FormRow icon={<UsersIcon />}>
            <dl className={styles.details}>
              <dt className={styles.term}>Who</dt>
              <dd className={styles.value}>
                <AvatarStack
                  members={summary.attendees}
                  label={summary.attendeeNames}
                />
              </dd>
            </dl>
          </FormRow>
        )}
      </FormGroup>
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
            variant="danger-quiet"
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
