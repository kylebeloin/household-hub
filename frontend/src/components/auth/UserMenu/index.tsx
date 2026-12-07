import { useState } from "react";
import { NavLink } from "react-router";
import { useUser, useUserStore } from "../../../contexts/user";
import { tryCatch } from "../../../utils/tryCatch";
import { useNotifyError } from "../../notifications";
import { Avatar } from "../../user/Avatar";
import { AuthBoundary } from "../AuthBoundary";
import { UserMenuFallback } from "./Fallback";
import styles from "./styles.module.css";

function UserMenuContent() {
  const user = useUser();
  const { logout } = useUserStore();
  const notifyError = useNotifyError();
  const [pending, setPending] = useState(false);

  async function signOut() {
    if (pending) return;
    setPending(true);
    const [, error] = await tryCatch(logout);
    setPending(false);
    if (error)
      notifyError("logout-failed", "Sign out failed. Please try again.");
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
    <AuthBoundary fallback={<UserMenuFallback />}>
      <UserMenuContent />
    </AuthBoundary>
  );
}
