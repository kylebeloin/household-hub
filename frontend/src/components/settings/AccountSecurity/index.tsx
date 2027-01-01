import { useState } from "react";
import { useUserStore } from "../../../contexts/user";
import type { IUser } from "../../../models";
import { tryCatch } from "../../../utils/tryCatch";
import { useFormInput } from "../../../view-models/useFormInput";
import { Button } from "../../actions/Button";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { ConfirmDialog } from "../../overlays";
import type { IAccountSecurityFormInputs } from "./IAccountSecurityFormInputs";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "password-change-failed",
    message: "Password could not be changed. Please try again.",
  },
};

export function AccountSecurity({ user }: { user: IUser }) {
  const { changePassword, logoutAll } = useUserStore();
  const { values, bind } = useFormInput<IAccountSecurityFormInputs>({
    currentPassword: "",
    newPassword: "",
    confirmation: "",
  });
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function revoke() {
    setPending(true);
    const [, failure] = await tryCatch(() => logoutAll(user));
    setPending(false);
    if (failure) setError("Could not sign out all devices. Please try again.");
    else setConfirming(false);
  }

  return (
    <Card className={styles.card} aria-labelledby="security-heading">
      <h2 className={styles.heading} id="security-heading">
        Account security
      </h2>
      <p className={styles.help}>
        Changing your password signs you out on all devices.
      </p>
      <Form
        action={async () => {
          const changed = await changePassword(
            user,
            values.currentPassword,
            values.newPassword,
          );
          return changed
            ? undefined
            : {
                error: "Current password is incorrect.",
              };
        }}
        validate={() =>
          values.newPassword === values.confirmation
            ? null
            : "New passwords do not match."
        }
        messages={messages}
      >
        <FormGroup>
          <FormRow>
            <TextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={1024}
              {...bind("currentPassword")}
            />
          </FormRow>
          <FormRow>
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={1024}
              {...bind("newPassword")}
            />
          </FormRow>
          <FormRow>
            <TextField
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={1024}
              {...bind("confirmation")}
            />
          </FormRow>
        </FormGroup>
        <FormMessages />
        <SubmitButton label="Change password" />
      </Form>
      <Button
        className={styles.button}
        variant="outline-transparent"
        type="button"
        onClick={() => {
          setError("");
          setConfirming(true);
        }}
      >
        Sign out all devices
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Sign out all devices?"
        message="This also signs you out on this device."
        confirmLabel="Sign out all"
        pending={pending}
        error={error}
        onConfirm={() => void revoke()}
        onCancel={() => setConfirming(false)}
      />
    </Card>
  );
}
