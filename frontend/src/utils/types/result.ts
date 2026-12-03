/**
 * Represents a result of some operation that failed or succeeded.
 *
 * By checking for the presence of `null` in the second position of the tuple,
 * you can determine if the operation was successful or not, and TypeScript will
 * automatically narrow the type of the first position to the expected result.
 * Although the type of the "failure" value can be customized, it is strongly
 * encouraged to use a truthy value.
 *
 * @example
 * const [result, error] = someOperation(); // [string, null] | [null, Error]
 * if (error) { return console.error('Operation failed:', error); }
 * console.log(`Operation succeeded: ${result}`);
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- `{}` deliberately excludes null and undefined.
export type Result<T, E extends {} = Error> =
  | [data: T, null]
  | [null, error: E];
