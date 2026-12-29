import { useState, type ReactNode } from "react";
import { NavLink } from "react-router";
import { useUser, useUserStore } from "../../../contexts/user";
import { EnvironmentService } from "../../../services/environment";
import { tryCatch } from "../../../utils/tryCatch";
import { Button } from "../../actions/Button";
import { ChoreIcon, HomeIcon, MoreIcon, SettingsIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { Popover } from "../../overlays";
import { Avatar } from "../../user/Avatar";
import { AuthBoundary } from "../AuthBoundary";
import { UserMenuFallback } from "./Fallback";
import styles from "./styles.module.css";

interface IAccountLink {
  to: string;
  label: string;
  icon?: ReactNode;
}

const links: IAccountLink[] = [
  { to: "/household", label: "Household" },
  { to: "/settings", label: "Settings", icon: <SettingsIcon /> },
  { to: "/kiosk", label: "Kiosk mode" },
  ...(EnvironmentService.isProduction() ? [] : [{ to: "/dev", label: "Dev" }]),
];
const adminLinks: IAccountLink[] = [{ to: "/jobs", label: "Background jobs" }];

const moreLinks: IAccountLink[] = [
  { to: "/", label: "Home", icon: <HomeIcon /> },
  { to: "/chores", label: "Chores", icon: <ChoreIcon /> },
  ...links,
];

interface IUserMenuProps {
  dockClassName?: string;
}

function UserMenuContent({ dockClassName }: IUserMenuProps) {
  const user = useUser();
  const { logout } = useUserStore();
  const notifyError = useNotifyError();
  const [pending, setPending] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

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
  const close = () => setAnchor(null);
  const destinations = dockClassName ? moreLinks : links;
  return (
    <>
      <button
        className={dockClassName ?? styles.trigger}
        type="button"
        aria-label={
          dockClassName ? "More" : `Account menu for ${user.displayName}`
        }
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {dockClassName ? (
          <span className={styles.moreIcon}>
            <MoreIcon />
          </span>
        ) : (
          <Avatar
            userId={user.id}
            name={user.displayName}
            color={user.settings.color}
            avatarUrl={user.settings.avatarUrl}
          />
        )}
      </button>
      <Popover
        open={anchor !== null}
        anchor={anchor}
        onClose={close}
        title={user.displayName}
      >
        <nav aria-label="Account">
          <ul className={styles.items}>
            {[
              ...destinations,
              ...(user.role === "admin" ? adminLinks : []),
            ].map(({ to, label, icon }) => (
              <li key={to}>
                <NavLink className={styles.item} to={to} onClick={close}>
                  {label}
                  {icon && <span className={styles.icon}>{icon}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <Button
          className={styles.signOut}
          type="button"
          variant="outline-transparent"
          onClick={signOut}
          disabled={pending}
        >
          {pending ? "Signing out…" : "Sign out"}
        </Button>
      </Popover>
    </>
  );
}

export function UserMenu(props: IUserMenuProps) {
  return (
    <AuthBoundary fallback={<UserMenuFallback />}>
      <UserMenuContent {...props} />
    </AuthBoundary>
  );
}
