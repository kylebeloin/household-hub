export type HouseholdError =
  | "forbidden"
  | "not-found"
  | "conflict"
  | "stale-household";

export type HouseholdResult<T> =
  | { value: T; error?: never }
  | { error: HouseholdError; value?: never };
