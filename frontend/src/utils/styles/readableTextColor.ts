const hexColor = /^#[\da-f]{6}$/i;

/**
 * Black or white, whichever reads better on a user-chosen `#rrggbb` colour.
 * Returns undefined for anything else (`currentColor`, a token) so the caller's fallback applies.
 */
export function readableTextColor(background: string): string | undefined {
  if (!hexColor.test(background)) return undefined;
  const channels = [1, 3, 5].map((index) => {
    const channel = parseInt(background.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  // Where black and white give equal contrast: sqrt(1.05 * 0.05) - 0.05.
  return luminance > 0.179 ? "#000000" : "#ffffff";
}
