import type { IHouseholdMember } from "../../../models";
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
          <strong>{member.displayName}</strong> — {member.email} ({member.role}
          {member.id === ownerUserId ? ", owner" : ""})
        </li>
      ))}
    </ul>
  );
}
