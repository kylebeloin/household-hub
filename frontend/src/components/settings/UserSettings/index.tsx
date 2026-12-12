import type { IUser } from "../../../models";
import { useSignedInUser, useUserStore } from "../../../contexts/user";
import {
  INVALID_TIME_ZONE_MESSAGE,
  isValidTimeZone,
} from "../../../utils/timezone";
import { Form, type IFormMessages } from "../../forms/Form";
import { createFormModelContext } from "../../forms/FormModel";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { Avatar, fallbackColor } from "../../user/Avatar";
import { ColorPicker } from "../ColorPicker";
import { AccountSecurity } from "../AccountSecurity";
import type { IUserSettingsFormInputs } from "./IUserSettingsFormInputs";
import { PageTitle } from "../../navigation/PageTitle";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "settings-write-failed",
    message: "Settings could not be saved. Please try again.",
  },
  stale: {
    key: "settings-session-changed",
    message:
      "Your session changed. Your settings were not saved; check the current account before trying again.",
  },
};

interface ISettingsPayload {
  color: string | null;
  timezone: string | null;
}

const { Provider: SettingsFormProvider, useFormData: useSettingsForm } =
  createFormModelContext<IUserSettingsFormInputs, ISettingsPayload>();

interface ISettingsContentProps {
  user: IUser;
}

function SettingsFields({ user }: ISettingsContentProps) {
  const { settings } = user;
  const { values, set, bind } = useSettingsForm();

  return (
    <Form
      messages={messages}
      onSuccess={() => set("timezone", values.timezone.trim())}
    >
      <ColorPicker
        color={values.color}
        defaultColor={fallbackColor(user.id)}
        onChange={(color) => set("color", color)}
        preview={
          <Avatar
            userId={user.id}
            name={user.displayName}
            color={values.color}
            avatarUrl={settings.avatarUrl}
          />
        }
      />
      <TextField
        label="Personal time zone"
        placeholder="e.g. Europe/London"
        help="Leave blank to use the household's."
        {...bind("timezone")}
      />
      <FormMessages />
      <SubmitButton label="Save settings" pendingLabel="Saving…" />
    </Form>
  );
}

function SettingsContent({ user }: ISettingsContentProps) {
  const { settings } = user;
  const { updateSettings } = useUserStore();

  return (
    <div className={styles.container}>
      <PageTitle>Settings</PageTitle>
      <Card as="div">
        <SettingsFormProvider
          initialValues={{
            color: settings.color,
            timezone: settings.timezone ?? "",
          }}
          normalize={(values) => ({
            color: values.color,
            timezone: values.timezone.trim() || null,
          })}
          validate={(values) =>
            values.timezone && !isValidTimeZone(values.timezone)
              ? INVALID_TIME_ZONE_MESSAGE
              : null
          }
          mode="changes"
          noChangesMessage="No changes to save."
          action={async (changes) => {
            await updateSettings(user, changes);
            return { message: "Settings saved." };
          }}
        >
          <SettingsFields user={user} />
        </SettingsFormProvider>
      </Card>
      <AccountSecurity user={user} />
    </div>
  );
}

export function UserSettings() {
  const user = useSignedInUser();
  return <SettingsContent key={user.id} user={user} />;
}
