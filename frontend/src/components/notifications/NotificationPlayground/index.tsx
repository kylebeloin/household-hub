import { NotificationType } from "../NotificationType";
import type { INotification } from "../types";
import { useNotification } from "../useNotification";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

/** Development tool for previewing how each kind of notification appears. */
export function NotificationPlayground() {
  const notify = useNotification();

  const scenarios: { label: string; create: () => INotification }[] = [
    {
      label: "Info",
      create: () => ({
        type: NotificationType.Basic,
        content: {
          title: "Calendar synced",
          body: "3 new events were imported.",
        },
      }),
    },
    {
      label: "Info (2 seconds)",
      create: () => ({
        type: NotificationType.Basic,
        content: { body: "This one disappears quickly." },
        options: { duration: 2000 },
      }),
    },
    {
      label: "Custom JSX",
      create: () => ({
        type: NotificationType.Custom,
        content: (
          <span>
            A <strong>custom</strong> body with <em>JSX</em>.
          </span>
        ),
      }),
    },
    {
      label: "Clickable",
      create: () => ({
        type: NotificationType.Basic,
        content: { title: "Click me", body: "Clicking queues another toast." },
        onClick: () =>
          notify({
            type: NotificationType.Basic,
            content: { body: "You clicked a notification." },
          }),
      }),
    },
    {
      label: "Error",
      create: () => ({
        type: NotificationType.Basic,
        content: {
          title: "Something went wrong",
          body: "Each click adds another banner.",
        },
        options: { isError: true },
      }),
    },
    {
      label: "Error (deduplicated)",
      create: () => ({
        type: NotificationType.Basic,
        key: "playground-error",
        content: {
          title: "Connection lost",
          body: "Repeated clicks replace this banner and restart its timer.",
        },
        options: { isError: true },
      }),
    },
  ];

  return (
    <Card className={styles.card} aria-labelledby="playground-heading">
      <h2 className={styles.title} id="playground-heading">
        Notification playground
      </h2>
      <div className={styles.actions}>
        {scenarios.map(({ label, create }) => (
          <button
            key={label}
            className={styles.button}
            type="button"
            onClick={() => notify(create())}
          >
            {label}
          </button>
        ))}
      </div>
    </Card>
  );
}
