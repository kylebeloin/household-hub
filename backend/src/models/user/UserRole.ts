/**
 * Describes an application user's role within the system.
 */
export const UserRole = {
  Admin: "admin",
  Member: "member",
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];
