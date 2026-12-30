import type { CSSProperties } from "react";
import { readableTextColor } from "../../../utils/styles/readableTextColor";

// Default light palette for colour inputs when CSS values cannot be resolved.
const fallbackColors = [
  "#3c67e9",
  "#7047eb",
  "#b520e6",
  "#e0662b",
  "#6f8ff5",
  "#9a7cf3",
];

/** The member token (1 to 6) a user without a chosen colour is drawn in. */
export function fallbackMember(userId: string): number {
  let hash = 0;
  for (const character of userId) {
    hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0;
  }
  return (hash % fallbackColors.length) + 1;
}

export function fallbackColor(userId: string): string {
  return fallbackColors[fallbackMember(userId) - 1];
}

/** A chosen colour keeps its contrast rule; otherwise the theme's member tokens apply. */
export function avatarColors(
  userId: string,
  color: string | null | undefined,
): Pick<CSSProperties, "backgroundColor" | "color"> {
  const text = color && readableTextColor(color);
  if (color && text) return { backgroundColor: color, color: text };
  const member = fallbackMember(userId);
  return {
    backgroundColor: `var(--color-member-${member})`,
    color: `var(--color-on-member-${member})`,
  };
}
