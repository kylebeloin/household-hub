import { Link } from "react-router";
import { useFullscreen } from "../../../utils/media";
import { IconButton } from "../../actions/IconButton";
import { ExitIcon, ExpandIcon, ShrinkIcon } from "../../icons";
import { Tooltip } from "../../overlays";
import styles from "./styles.module.css";

/** Full screen and leaving the kiosk, as icons in the top corner. */
export function KioskActions() {
  const fullscreen = useFullscreen();
  return (
    <nav className={styles.actions} aria-label="Kiosk">
      {fullscreen.available && (
        <IconButton
          label={fullscreen.active ? "Exit full screen" : "Full screen"}
          onClick={fullscreen.active ? fullscreen.exit : fullscreen.enter}
        >
          {fullscreen.active ? <ShrinkIcon /> : <ExpandIcon />}
        </IconButton>
      )}
      <Tooltip content="Exit kiosk">
        {(trigger) => (
          <Link
            {...trigger}
            className={styles.action}
            to="/"
            aria-label="Exit kiosk"
          >
            <ExitIcon />
          </Link>
        )}
      </Tooltip>
    </nav>
  );
}
