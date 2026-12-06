import { useState, type SubmitEvent } from "react";
import type { IHouseholdMemberInput } from "../../../models";
import styles from "./styles.module.css";

interface IAddMemberFormProps {
  pending: boolean;
  onAdd: (input: IHouseholdMemberInput) => Promise<boolean>;
}

export function AddMemberForm({ pending, onAdd }: IAddMemberFormProps) {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!displayName.trim() || !email.trim()) {
      setError("Enter a display name and email.");
      return;
    }
    setError("");
    if (
      await onAdd({
        email: email.trim(),
        displayName: displayName.trim(),
        password,
      })
    ) {
      setEmail("");
      setDisplayName("");
      setPassword("");
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.label} htmlFor="member-name">
        Display name
      </label>
      <input
        className={styles.input}
        id="member-name"
        required
        maxLength={200}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
      />
      <label className={styles.label} htmlFor="member-email">
        Email
      </label>
      <input
        className={styles.input}
        id="member-email"
        type="email"
        required
        maxLength={254}
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <label className={styles.label} htmlFor="member-password">
        Initial password
      </label>
      <input
        className={styles.input}
        id="member-password"
        type="password"
        required
        minLength={12}
        maxLength={1024}
        autoComplete="new-password"
        aria-describedby="password-help"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <small id="password-help">At least 12 characters.</small>
      <p className={styles.error} role="alert">
        {error}
      </p>
      <button className={styles.button} type="submit" disabled={pending}>
        Add member
      </button>
    </form>
  );
}
