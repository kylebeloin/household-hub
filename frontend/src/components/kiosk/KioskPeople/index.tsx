import type { IHouseholdMember } from "../../../models";
import { UsersIcon } from "../../icons";
import { Tooltip } from "../../overlays";
import { Avatar } from "../../user/Avatar";
import styles from "./styles.module.css";

interface IKioskPeopleProps {
  members: IHouseholdMember[];
  /** Whose day is shown; `null` for everyone. */
  personId: string | null;
  onChange: (personId: string | null) => void;
}

/** Narrows the kiosk to one member's day; tapping them again shows everyone. */
export function KioskPeople({
  members,
  personId,
  onChange,
}: IKioskPeopleProps) {
  return (
    <div className={styles.people} role="group" aria-label="Show whose day">
      <Tooltip content="Everyone">
        {(trigger) => (
          <button
            {...trigger}
            className={styles.person}
            type="button"
            aria-label="Everyone"
            aria-pressed={personId === null}
            onClick={() => onChange(null)}
          >
            <span className={styles.everyone}>
              <UsersIcon />
            </span>
          </button>
        )}
      </Tooltip>
      {members.map((member) => (
        <Tooltip key={member.id} content={member.displayName}>
          {(trigger) => (
            <button
              {...trigger}
              className={styles.person}
              type="button"
              aria-label={member.displayName}
              aria-pressed={personId === member.id}
              onClick={() =>
                onChange(personId === member.id ? null : member.id)
              }
            >
              <Avatar
                userId={member.id}
                name={member.displayName}
                color={member.settings.color}
                avatarUrl={member.settings.avatarUrl}
              />
            </button>
          )}
        </Tooltip>
      ))}
    </div>
  );
}
