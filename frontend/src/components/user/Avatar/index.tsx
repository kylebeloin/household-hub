import { useState } from "react";
import { avatarColors } from "./avatarColors";
import styles from "./styles.module.css";

export { useFallbackColor } from "./useFallbackColor";

interface IAvatarProps {
  userId: string;
  name: string;
  color?: string | null;
  avatarUrl?: string | null;
  size?: "sm" | "md";
  /** Names the avatar for assistive tech; without it the avatar is decorative. */
  label?: string;
}

export function Avatar({
  userId,
  name,
  color,
  avatarUrl,
  size = "md",
  label,
}: IAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0].toLocaleUpperCase())
    .join("");

  return (
    <span
      className={size === "sm" ? styles.small : styles.avatar}
      style={avatarColors(userId, color)}
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
    >
      {avatarUrl && avatarUrl !== failedUrl ? (
        <img
          className={styles.image}
          src={avatarUrl}
          alt=""
          onError={() => setFailedUrl(avatarUrl)}
        />
      ) : (
        initials || "?"
      )}
    </span>
  );
}
