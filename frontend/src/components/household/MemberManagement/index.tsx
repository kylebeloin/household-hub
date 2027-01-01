import { useState } from "react";
import type { IHouseholdMember, IHouseholdMemberUpdate } from "../../../models";
import { useFormInput } from "../../../view-models/useFormInput";
import { Button } from "../../actions/Button";
import { Form } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { ConfirmDialog } from "../../overlays";
import { householdFormMessages } from "../householdFormMessages";
import type { IMemberManagementFormInputs } from "./IMemberManagementFormInputs";
import type { IMemberPasswordFormInputs } from "./IMemberPasswordFormInputs";
import styles from "./styles.module.css";

interface IMemberManagementProps {
  member: IHouseholdMember;
  currentUserId: string;
  ownerUserId: string | null;
  isAdmin: boolean;
  disabled: boolean;
  onStale: () => void;
  onUpdate: (id: string, input: IHouseholdMemberUpdate) => Promise<void>;
  onResetPassword: (id: string, password: string) => Promise<void>;
  onRemove: (id: string) => Promise<string | null>;
  onClose: () => void;
}

export function MemberManagement({
  member,
  currentUserId,
  ownerUserId,
  isAdmin,
  disabled,
  onStale,
  onUpdate,
  onResetPassword,
  onRemove,
  onClose,
}: IMemberManagementProps) {
  const { values, bind } = useFormInput<IMemberManagementFormInputs>({
    displayName: member.displayName,
    role: member.role,
  });
  const passwordForm = useFormInput<IMemberPasswordFormInputs>({
    password: "",
    confirmation: "",
  });
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const isSelf = member.id === currentUserId;
  const canEditRole = isAdmin && !isSelf;
  const includeRole = canEditRole && values.role !== member.role;

  return (
    <div className={styles.content}>
      <Form
        action={() =>
          onUpdate(member.id, {
            displayName: values.displayName,
            ...(includeRole ? { role: values.role } : {}),
          })
        }
        messages={householdFormMessages}
        onStale={onStale}
        onSuccess={onClose}
        disabled={disabled}
      >
        <FormGroup>
          <FormRow>
            <TextField
              label="Display name"
              required
              maxLength={200}
              {...bind("displayName")}
            />
          </FormRow>
          {canEditRole && (
            <FormRow>
              <label className={styles.field}>
                <span className={styles.label}>Role</span>
                <select className={styles.select} {...bind("role")}>
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
            </FormRow>
          )}
        </FormGroup>
        <FormMessages />
        <SubmitButton label="Save member" />
      </Form>
      {!isSelf && (
        <Form
          action={() =>
            onResetPassword(member.id, passwordForm.values.password)
          }
          validate={() =>
            passwordForm.values.password === passwordForm.values.confirmation
              ? null
              : "Passwords do not match."
          }
          messages={householdFormMessages}
          onStale={onStale}
          onSuccess={onClose}
          disabled={disabled}
        >
          <p>Resetting the password signs this member out on all devices.</p>
          <FormGroup>
            <FormRow>
              <TextField
                label="Temporary password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={1024}
                {...passwordForm.bind("password")}
              />
            </FormRow>
            <FormRow>
              <TextField
                label="Confirm temporary password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={1024}
                {...passwordForm.bind("confirmation")}
              />
            </FormRow>
          </FormGroup>
          <FormMessages />
          <SubmitButton label="Reset password" />
        </Form>
      )}
      {!isSelf && member.id !== ownerUserId && (
        <>
          <Button
            type="button"
            variant="danger-quiet"
            className={styles.remove}
            disabled={disabled}
            onClick={() => {
              setError("");
              setConfirming(true);
            }}
          >
            Remove member
          </Button>
          <ConfirmDialog
            open={confirming}
            title="Remove this member?"
            message="Their account remains, but they will be signed out and removed from this household's active assignments and calendars. History is kept."
            confirmLabel="Remove member"
            destructive
            pending={disabled}
            error={error}
            onConfirm={() => {
              void onRemove(member.id).then((message) => {
                if (message) setError(message);
                else {
                  setConfirming(false);
                  onClose();
                }
              });
            }}
            onCancel={() => setConfirming(false)}
          />
        </>
      )}
    </div>
  );
}
