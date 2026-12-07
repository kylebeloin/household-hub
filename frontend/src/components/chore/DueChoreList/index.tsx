import {
  type IDueChoreRow,
  type IOccurrenceCommands,
} from "../../../view-models/chore";
import { DueChoreItem } from "../DueChoreItem";
import styles from "./styles.module.css";

interface IDueChoreListProps {
  items: IDueChoreRow[];
  commands: IOccurrenceCommands;
  empty: string;
}

export function DueChoreList({ items, commands, empty }: IDueChoreListProps) {
  if (!items.length) return <p className={styles.empty}>{empty}</p>;
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <DueChoreItem key={item.id} item={item} commands={commands} />
      ))}
    </ul>
  );
}
