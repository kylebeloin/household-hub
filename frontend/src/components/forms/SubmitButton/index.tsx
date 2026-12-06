import { useForm } from "../Form";
import styles from "./styles.module.css";

interface ISubmitButtonProps {
  label: string;
  pendingLabel?: string;
  /** Extra condition on top of the form's own disabled state. */
  disabled?: boolean;
}

export function SubmitButton({
  label,
  pendingLabel,
  disabled,
}: ISubmitButtonProps) {
  const { pending } = useForm();
  return (
    <button className={styles.button} type="submit" disabled={disabled}>
      {pending && pendingLabel ? pendingLabel : label}
    </button>
  );
}
