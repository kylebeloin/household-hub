import type { ReactNode } from "react";
import type { IHouseholdMember } from "../../../models";
import { Avatar } from "../Avatar";
import styles from "./styles.module.css";

interface IMemberChipProps {
  member: IHouseholdMember;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Extra text after the avatar, such as a turn number. */
  badge?: ReactNode;
}

/** A member's avatar with an accessible name and selection state. */
export function MemberChip({
  member,
  checked,
  onChange,
  disabled,
  badge,
}: IMemberChipProps) {
  return (
    <label className={styles.chip}>
      <input
        className={styles.input}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <Avatar
        userId={member.id}
        name={member.displayName}
        color={member.settings.color}
        avatarUrl={member.settings.avatarUrl}
        size="sm"
      />
      <span className={styles.name}>{member.displayName}</span>
      {badge && <span className={styles.badge}>{badge}</span>}
    </label>
  );
}
