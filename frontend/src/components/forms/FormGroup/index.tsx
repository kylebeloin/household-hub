import type { ReactNode } from "react";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

interface IFormGroupProps {
  children: ReactNode;
}

export function FormGroup({ children }: IFormGroupProps) {
  return (
    <Card as="div" className={styles.group}>
      {children}
    </Card>
  );
}

interface IFormRowProps {
  icon?: ReactNode;
  children: ReactNode;
}

export function FormRow({ icon, children }: IFormRowProps) {
  return (
    <div className={styles.row}>
      {icon && <span className={styles.icon}>{icon}</span>}
      <div className={styles.content}>{children}</div>
    </div>
  );
}
