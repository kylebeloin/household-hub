import type { IHouseholdMember } from "../../../models";
import { UsersIcon } from "../../icons";
import { Avatar } from "../Avatar";
import styles from "./styles.module.css";

interface IMemberAvatarProps {
  /** `null` for nobody in particular, shown as a group icon. */
  member: IHouseholdMember | null;
  /** Defaults to the member's name, or `emptyLabel`. */
  label?: string;
  /** What `null` means here, such as "Anyone" or "Shared". */
  emptyLabel?: string;
  size?: "sm" | "md";
}

/** A household member's avatar, named for assistive tech. */
export function MemberAvatar({
  member,
  label,
  emptyLabel = "Anyone",
  size = "sm",
}: IMemberAvatarProps) {
  if (!member)
    return (
      <span
        className={size === "sm" ? styles.emptySmall : styles.empty}
        role="img"
        aria-label={label ?? emptyLabel}
      >
        <UsersIcon />
      </span>
    );
  return (
    <Avatar
      userId={member.id}
      name={member.displayName}
      color={member.settings.color}
      avatarUrl={member.settings.avatarUrl}
      size={size}
      label={label ?? member.displayName}
    />
  );
}
