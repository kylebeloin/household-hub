import { useId } from "react";
import { useCalendarManagerViewModel } from "../../../view-models/calendar";
import { AddCalendarForm } from "../AddCalendarForm";
import { CalendarSettingsItem } from "../CalendarSettingsItem";
import styles from "./styles.module.css";

interface ICalendarManagerProps {
  onClose: () => void;
}

/** Add, rename, recolour, reassign and delete the household's calendars. */
export function CalendarManager({ onClose }: ICalendarManagerProps) {
  const id = useId();
  const vm = useCalendarManagerViewModel();
  return (
    <section className={styles.manager} aria-labelledby={id}>
      <div className={styles.header}>
        <h2 className={styles.heading} id={id}>
          Manage calendars
        </h2>
        <button className={styles.button} type="button" onClick={onClose}>
          Done
        </button>
      </div>
      <ul className={styles.list}>
        {vm.calendars.map(({ calendar, ownerLabel }) => (
          <CalendarSettingsItem
            key={calendar.id}
            calendar={calendar}
            ownerLabel={ownerLabel}
            members={vm.members}
            canDelete={vm.calendars.length > 1}
            busy={vm.busy}
            onSave={(input) => vm.update(calendar.id, input)}
            onDelete={() => vm.remove(calendar.id)}
          />
        ))}
      </ul>
      <h3 className={styles.subheading}>Add a calendar</h3>
      <AddCalendarForm
        key={vm.nextColor}
        members={vm.members}
        color={vm.nextColor}
        onAdd={vm.create}
      />
    </section>
  );
}
