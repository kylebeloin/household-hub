export const subscriptionAttendeesMigration = {
  version: 13,
  name: "calendar-subscription-attendees",
  sql: `
    CREATE TABLE calendar_subscription_attendees (
      subscription_id uuid NOT NULL REFERENCES calendar_subscriptions(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (subscription_id, user_id)
    );
    CREATE INDEX calendar_subscription_attendees_user_id_idx
      ON calendar_subscription_attendees(user_id);

    -- Existing subscriptions are for whoever added them.
    INSERT INTO calendar_subscription_attendees (subscription_id, user_id)
      SELECT id, created_by FROM calendar_subscriptions WHERE created_by IS NOT NULL;
    INSERT INTO event_attendees (event_id, user_id)
      SELECT e.id, s.created_by FROM calendar_subscriptions s
      JOIN events e ON e.calendar_id = s.calendar_id
      WHERE s.created_by IS NOT NULL
      ON CONFLICT DO NOTHING;
  `,
} as const;
