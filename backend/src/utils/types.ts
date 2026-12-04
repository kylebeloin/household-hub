/** Success is `[data, null]`, failure is `[null, error]`; check the second element first. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- `{}` deliberately excludes null and undefined.
export type Result<T, E extends {} = Error> =
  | [data: T, null]
  | [null, error: E];
