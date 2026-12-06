import { useForm } from "../Form";
import styles from "./styles.module.css";

interface ISubmitButtonProps {
  label: string;
  pendingLabel?: string;
}

export function SubmitButton({ label, pendingLabel }: ISubmitButtonProps) {
  const { pending } = useForm();
  return (
    <button className={styles.button} type="submit">
      {pending && pendingLabel ? pendingLabel : label}
    </button>
  );
}
