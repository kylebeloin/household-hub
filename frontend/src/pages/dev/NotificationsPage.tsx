import { PageIntro } from "../../components/content/PageIntro";
import { NotificationPlayground } from "../../components/notifications/NotificationPlayground";

export function NotificationsPage() {
  return (
    <>
      <PageIntro
        title="Notifications"
        description="Trigger each kind of notification to see how it appears."
      />
      <NotificationPlayground />
    </>
  );
}
