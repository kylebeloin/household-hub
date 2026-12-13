import type { IHouseholdMember } from "../../../models";
import { Button } from "../../actions/Button";
import { Avatar } from "../../user/Avatar";
import styles from "./styles.module.css";

interface IMemberListProps {
  members: IHouseholdMember[];
  ownerUserId: string | null;
  canManage: boolean;
  isAdmin: boolean;
  onManage: (member: IHouseholdMember) => void;
}

export function MemberList({
  members,
  ownerUserId,
  canManage,
  isAdmin,
  onManage,
}: IMemberListProps) {
  if (members.length === 0) return <p>No members yet.</p>;
  return (
    <ul className={styles.list}>
      {members.map((member) => (
        <li className={styles.member} key={member.id}>
          <Avatar
            userId={member.id}
            name={member.displayName}
            color={member.settings.color}
            avatarUrl={member.settings.avatarUrl}
          />
          <span className={styles.text}>
            <span className={styles.name}>
              {member.displayName}
              {member.role === "admin" && (
                <span className={styles.badge}>Admin</span>
              )}
              {member.id === ownerUserId && (
                <span className={styles.badge}>Owner</span>
              )}
            </span>
            {canManage && (isAdmin || member.role !== "admin") && (
              <Button
                type="button"
                className={styles.manage}
                onClick={() => onManage(member)}
                aria-label={`Manage ${member.displayName}`}
              >
                Manage
              </Button>
            )}
            <span className={styles.email}>{member.email}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
