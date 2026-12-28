import { useSyncExternalStore } from "react";
import { fallbackColor, fallbackMember } from "./avatarColors";

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-palette", "data-scheme", "style"],
  });
  return () => observer.disconnect();
}

function toHex(color: string): string | null {
  const channels = color
    .match(/\d+(?:\.\d+)?/g)
    ?.slice(0, 3)
    .map(Number);
  if (channels?.length !== 3) return null;
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The member colour the active theme draws this user's avatar in, as `#rrggbb` for a colour input.
 * Re-reads it when the theme or light/dark scheme on `<html>` changes.
 */
export function useFallbackColor(userId: string): string {
  const member = fallbackMember(userId);
  return useSyncExternalStore(subscribe, () => {
    const probe = document.createElement("span");
    probe.hidden = true;
    probe.style.color = `var(--color-member-${member})`;
    document.body.append(probe);
    const color = toHex(getComputedStyle(probe).color);
    probe.remove();
    return color ?? fallbackColor(userId);
  });
}
