import { useEffect, useId, useRef, type ComponentProps } from "react";
import { classes } from "../../../utils/styles/classes";
import styles from "./styles.module.css";

export interface ITextFieldProps extends Omit<
  ComponentProps<"input">,
  "id" | "className"
> {
  label: string;
  inputClassName?: string;
  labelClassName?: string;
  /** Hint shown under the input and announced with it. */
  help?: string;
}

/** A labelled input; inside a `Form` it is disabled with the rest of the form. */
export function TextField({
  label,
  help,
  inputClassName,
  labelClassName,
  ...inputProps
}: ITextFieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  return (
    <div className={styles.field}>
      <label className={classes(styles.label, labelClassName)} htmlFor={id}>
        {label}
      </label>
      <input
        {...inputProps}
        className={classes(styles.input, inputClassName)}
        id={id}
        aria-describedby={help ? helpId : inputProps["aria-describedby"]}
      />
      {help && (
        <small id={helpId} className={styles.help}>
          {help}
        </small>
      )}
    </div>
  );
}

/** An entity's editable heading; the label remains available to assistive technology. */
export function TitleField({
  autoFocus,
  placeholder,
  label,
  ...props
}: ITextFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);
  return (
    <TextField
      {...props}
      ref={input}
      label={label}
      placeholder={placeholder ?? label}
      labelClassName={styles.titleLabel}
      inputClassName={styles.titleInput}
    />
  );
}
