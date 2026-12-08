import type { IHouseholdMember } from "../../../models";
import { Avatar } from "../Avatar";
import styles from "./styles.module.css";

interface IAvatarStackProps {
  members: IHouseholdMember[];
  /** Read instead of the avatars, such as "Takes turns: Kyle, Masha". */
  label: string;
  /** Dims everyone else, such as to show whose turn is next. */
  activeId?: string | null;
}

/** Small overlapping avatars for a group of members. */
export function AvatarStack({ members, label, activeId }: IAvatarStackProps) {
  return (
    <span className={styles.stack} role="img" aria-label={label}>
      {members.map((member) => (
        <span
          className={
            activeId && member.id !== activeId ? styles.dimmed : styles.item
          }
          key={member.id}
        >
          <Avatar
            userId={member.id}
            name={member.displayName}
            color={member.settings.color}
            avatarUrl={member.settings.avatarUrl}
            size="sm"
          />
        </span>
      ))}
    </span>
  );
}
