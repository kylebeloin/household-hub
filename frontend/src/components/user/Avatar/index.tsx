import { useState } from "react";
import styles from "./styles.module.css";

interface IAvatarProps {
  userId: string;
  name: string;
  color?: string | null;
  avatarUrl?: string | null;
  size?: "sm" | "md";
  /** Names the avatar for assistive tech; without it the avatar is decorative. */
  label?: string;
}

const fallbackColors = [
  "#315d8a",
  "#805392",
  "#a43f52",
  "#39745e",
  "#8b5a28",
  "#526377",
];

export function fallbackColor(userId: string): string {
  let hash = 0;
  for (const character of userId) {
    hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0;
  }
  return fallbackColors[hash % fallbackColors.length];
}

function textColor(color: string): string {
  const channels = [1, 3, 5].map((index) => {
    const channel = parseInt(color.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.179 ? "#000000" : "#ffffff";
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
  const background =
    color && /^#[\da-f]{6}$/i.test(color) ? color : fallbackColor(userId);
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
      style={{ backgroundColor: background, color: textColor(background) }}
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
