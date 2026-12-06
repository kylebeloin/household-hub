import { use, useState } from "react";
import { NavLink } from "react-router";
import { NotificationType, useNotification } from "../../notifications";
import { Avatar } from "../../user/Avatar";
import { AuthBoundary } from "../AuthBoundary";
import { useUser } from "../UserProvider";
import styles from "./styles.module.css";

function UserMenuContent() {
  const { userPromise, logout } = useUser();
  const user = use(userPromise);
  const notify = useNotification();
  const [pending, setPending] = useState(false);

  async function signOut() {
    if (pending) return;
    setPending(true);
    try {
      await logout();
    } catch {
      notify({
        type: NotificationType.Basic,
        key: "logout-failed",
        content: {
          title: "Sign out failed",
          body: "Please try again.",
        },
        options: { isError: true },
      });
    } finally {
      setPending(false);
    }
  }

  if (!user) {
    return (
      <NavLink className={styles.link} to="/login">
        Sign in
      </NavLink>
    );
  }
  return (
    <div className={styles.menu}>
      <Avatar
        userId={user.id}
        name={user.displayName}
        color={user.settings.color}
        avatarUrl={user.settings.avatarUrl}
      />
      <span>{user.displayName}</span>
      <button
        className={styles.button}
        type="button"
        onClick={signOut}
        disabled={pending}
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}

export function UserMenu() {
  return (
    <AuthBoundary>
      <UserMenuContent />
    </AuthBoundary>
  );
}
