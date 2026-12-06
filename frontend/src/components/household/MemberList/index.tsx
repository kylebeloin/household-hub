import type { IHouseholdMember } from "../../../models";
import { Avatar } from "../../user/Avatar";
import styles from "./styles.module.css";

interface IMemberListProps {
  members: IHouseholdMember[];
  ownerUserId: string | null;
}

export function MemberList({ members, ownerUserId }: IMemberListProps) {
  if (members.length === 0) return <p>No members found.</p>;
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
          <span>
            <strong>{member.displayName}</strong> — {member.email} (
            {member.role}
            {member.id === ownerUserId ? ", owner" : ""})
          </span>
        </li>
      ))}
    </ul>
  );
}
