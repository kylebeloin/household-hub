import { useCalendarManagerViewModel } from "../../../view-models/calendar";
import { AddCalendarForm } from "../AddCalendarForm";
import { CalendarSettingsItem } from "../CalendarSettingsItem";
import { SubscribeCalendarForm } from "../SubscribeCalendarForm";
import styles from "./styles.module.css";

/** Add, subscribe to, rename, recolour, reassign and delete the household's calendars; shown in a modal. */
export function CalendarManager() {
  const vm = useCalendarManagerViewModel();
  return (
    <>
      <ul className={styles.list}>
        {vm.calendars.map(({ calendar, owner, ownerLabel }) => (
          <CalendarSettingsItem
            key={calendar.id}
            calendar={calendar}
            owner={owner}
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
      <h3 className={styles.subheading}>Subscribe to a calendar</h3>
      <SubscribeCalendarForm
        key={`subscribe-${vm.nextColor}`}
        color={vm.nextColor}
      />
    </>
  );
}
