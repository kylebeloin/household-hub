/**
 * Valid notification types.
 * A const object stands in for an enum because `erasableSyntaxOnly` forbids enums.
 */
export const NotificationType = {
  /** Simple, general use notification with predefined fields. */
  Basic: "basic",

  /** A notification with a custom JSX body. */
  Custom: "custom",
} as const;

export type NotificationType =
  (typeof NotificationType)[keyof typeof NotificationType];
