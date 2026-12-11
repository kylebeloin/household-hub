import { useSubscriptionStatusViewModel } from "../../../view-models/calendar";
import { Button } from "../../actions/Button";
import { useNotifyError } from "../../notifications";
import { MemberChip } from "../../user/MemberChip";
import styles from "./styles.module.css";

interface ISubscriptionStatusProps {
  calendarId: string;
  calendarName: string;
}

/** When a subscribed calendar last synced, with "Sync now", and who its events are for. */
export function SubscriptionStatus({
  calendarId,
  calendarName,
}: ISubscriptionStatusProps) {
  const vm = useSubscriptionStatusViewModel(calendarId);
  const notifyError = useNotifyError();

  function report(message: string | null) {
    if (message) notifyError(`calendar-subscription-${calendarId}`, message);
  }

  return (
    <>
      <div className={styles.status}>
        <p
          className={vm.failed ? styles.failed : styles.text}
          aria-live="polite"
        >
          {vm.updating ? "Updating…" : vm.status}
        </p>
        {vm.canSync && (
          <Button
            type="button"
            onClick={() => void vm.sync().then(report)}
            disabled={vm.busy}
            aria-label={`Sync ${calendarName} now`}
          >
            Sync now
          </Button>
        )}
      </div>
      {vm.canSync && (
        <fieldset className={styles.attendees} disabled={vm.busy}>
          <legend className={styles.legend}>Events are for</legend>
          <div className={styles.choices}>
            {vm.members.map((member) => (
              <MemberChip
                key={member.id}
                member={member}
                checked={vm.isAttending(member.id)}
                onChange={(checked) =>
                  void vm.setAttending(member.id, checked).then(report)
                }
              />
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}
